import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';
import type { AuditEntry } from './audit';

const USERS = 'users';
const DRIVERS = 'drivers';
const RIDES = 'rides';
const OPERATORS = 'adminOperators';
const NOTES = 'adminUserNotes';
const AUDIT = 'adminAuditLogs';
const USER_LIST_LIMIT = 50;
const USER_SCAN_LIMIT = 300;
const ACTIVITY_LIMIT = 50;
const NOTES_LIMIT = 50;

type UserStatus = 'active' | 'suspended' | 'banned' | 'deactivated';

const TERMINAL_RIDE_STATES = new Set([
  'RIDE_COMPLETED',
  'RIDE_CLOSED',
  'CANCELLED',
  'EXPIRED',
  'NO_SHOW',
  'RETURNED',
  'DELIVERY_FAILED',
]);

export interface UserMutationResult {
  data: unknown;
  audit: AuditEntry;
}

function maskPhone(phone: unknown): string | null {
  if (typeof phone !== 'string' || !phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return `•••${digits.slice(-4)}`;
}

function maskEmail(email: unknown): string | null {
  if (typeof email !== 'string' || !email.includes('@')) return null;
  const [name, domain] = email.split('@');
  return `${name.slice(0, 2)}•••@${domain}`;
}

/** banned > deactivated > suspended > active */
function userStatus(u: FirebaseFirestore.DocumentData): UserStatus {
  if (u.banned === true) return 'banned';
  if (u.isActive === false) return 'deactivated';
  const until = u.suspendedUntil;
  const suspended =
    typeof u.suspendedAt === 'object' &&
    u.suspendedAt !== null &&
    (until == null || (until instanceof Timestamp && until.toMillis() > Date.now()));
  if (suspended) return 'suspended';
  return 'active';
}

export interface UserDirectoryItem {
  uid: string;
  displayName: string;
  phone: string | null;
  role: string;
  status: UserStatus;
  driverStatus: string | null;
  joinedAt: string | null;
}

export class AdminUsersService {
  constructor(
    private readonly db: Firestore,
    private readonly auth: Auth,
  ) {}

  /** Spec rules §users: no self-target, no targeting admin operator accounts. */
  private async assertAllowedTarget(uid: string, actorUid: string) {
    if (uid === actorUid) {
      throw new OperatorError(
        'SELF_ACTION_DENIED',
        403,
        'Operators cannot perform account actions on their own uid.',
      );
    }
    const op = await this.db.collection(OPERATORS).doc(uid).get();
    if (op.exists) {
      throw new OperatorError(
        'CANNOT_TARGET_ADMIN',
        403,
        'Account actions cannot target admin operator accounts.',
      );
    }
  }

  /**
   * Spec rules §users: ban/deactivate are blocked while the user has an
   * in-flight ride (as passenger or assigned driver) unless
   * acknowledgeActiveRide:true. Returns void or throws 409.
   */
  private async assertNoActiveRide(uid: string) {
    const passengerSnap = await this.db
      .collection(RIDES)
      .where('passengerId', '==', uid)
      .orderBy('createdAt', 'desc')
      .orderBy('rideId', 'desc')
      .limit(20)
      .get()
      .catch(() => null);
    const active = (passengerSnap?.docs ?? []).find(
      (d) => !TERMINAL_RIDE_STATES.has(String(d.data().state ?? '')),
    );
    if (active) {
      throw new OperatorError(
        'ACTIVE_RIDE_CONFLICT',
        409,
        'User has an in-flight ride. Pass acknowledgeActiveRide:true to proceed.',
        { activeRideId: active.id },
      );
    }
    const driverSnap = await this.db.collection(DRIVERS).doc(uid).get();
    const activeRideId = driverSnap.data()?.activeRideId;
    if (typeof activeRideId === 'string' && activeRideId) {
      throw new OperatorError(
        'ACTIVE_RIDE_CONFLICT',
        409,
        'Driver has an in-flight ride. Pass acknowledgeActiveRide:true to proceed.',
        { activeRideId },
      );
    }
  }

  async list(opts: {
    role?: string;
    status?: string;
    q?: string;
    driverStatus?: string;
    isActive?: string;
    banned?: string;
    registeredAfter?: string;
    registeredBefore?: string;
    cursor?: string;
    limit?: number;
    unmask?: boolean;
  }) {
    const limit = Math.min(opts.limit ?? USER_LIST_LIMIT, 100);
    const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 86400_000);

    const [total, banned, deactivated, suspendedDocs, newWeek] = await Promise.all([
      this.db.collection(USERS).count().get().then((s) => s.data().count),
      this.db
        .collection(USERS)
        .where('banned', '==', true)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('isActive', '==', false)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('suspendedAt', '!=', null)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('createdAt', '>=', weekAgo)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
    ]);
    const restricted = banned + deactivated + suspendedDocs;
    const stats = {
      total,
      active: Math.max(0, total - restricted),
      restricted,
      newThisWeek: newWeek,
    };

    // Bounded scan ordered by doc id for cursor pagination; filters in-memory
    // (same bounded approach as the drivers directory).
    let query: FirebaseFirestore.Query = this.db
      .collection(USERS)
      .orderBy(FieldPath.documentId());
    if (opts.cursor) query = query.startAfter(opts.cursor);
    const snap = await query.limit(USER_SCAN_LIMIT).get();
    const q = (opts.q ?? '').trim().toLowerCase();
    let docs = snap.docs;
    if (opts.role && opts.role !== 'all') {
      docs = docs.filter((d) => (d.data().role ?? 'passenger') === opts.role);
    }
    if (opts.driverStatus) {
      docs = docs.filter((d) => (d.data().driverStatus ?? null) === opts.driverStatus);
    }
    if (opts.isActive === 'true' || opts.isActive === 'false') {
      const want = opts.isActive === 'true';
      docs = docs.filter((d) => (d.data().isActive !== false) === want);
    }
    if (opts.banned === 'true' || opts.banned === 'false') {
      const want = opts.banned === 'true';
      docs = docs.filter((d) => (d.data().banned === true) === want);
    }
    const afterMs = opts.registeredAfter ? Date.parse(opts.registeredAfter) : NaN;
    if (Number.isFinite(afterMs)) {
      docs = docs.filter((d) => {
        const c = d.data().createdAt;
        return c instanceof Timestamp && c.toMillis() >= afterMs;
      });
    }
    const beforeMs = opts.registeredBefore ? Date.parse(opts.registeredBefore) : NaN;
    if (Number.isFinite(beforeMs)) {
      docs = docs.filter((d) => {
        const c = d.data().createdAt;
        return c instanceof Timestamp && c.toMillis() <= beforeMs;
      });
    }
    if (q) {
      docs = docs.filter((d) => {
        const u = d.data();
        const name = typeof u.displayName === 'string' ? u.displayName.toLowerCase() : '';
        return (
          d.id.toLowerCase().startsWith(q) ||
          name.startsWith(q) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber.replace(/\D/g, '').endsWith(q.replace(/\D/g, '')))
        );
      });
    }

    let items = docs.map((d) => {
      const u = d.data();
      return {
        uid: d.id,
        displayName:
          (typeof u.displayName === 'string' && u.displayName) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
          d.id.slice(0, 10),
        phone: opts.unmask && typeof u.phoneNumber === 'string' ? u.phoneNumber : maskPhone(u.phoneNumber),
        role: u.role ?? 'passenger',
        status: userStatus(u),
        driverStatus: u.driverStatus ?? null,
        joinedAt: u.createdAt instanceof Timestamp ? u.createdAt.toDate().toISOString() : null,
      } satisfies UserDirectoryItem;
    });
    if (opts.status && opts.status !== 'all') {
      if (opts.status === 'restricted') {
        items = items.filter((i) => i.status !== 'active');
      } else {
        items = items.filter((i) => i.status === opts.status);
      }
    }
    const page = items.slice(0, limit);
    const nextCursor =
      items.length > limit || snap.docs.length === USER_SCAN_LIMIT
        ? (page[page.length - 1]?.uid ?? null)
        : null;
    return { items: page, stats, nextCursor };
  }

  async detail(uid: string, opts?: { unmask?: boolean }) {
    const snap = await this.db.collection(USERS).doc(uid).get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const u = snap.data()!;
    const unmask = opts?.unmask === true;

    const [driverSnap, notesSnap, ridesAsPassenger] = await Promise.all([
      this.db.collection(DRIVERS).doc(uid).get(),
      this.db
        .collection(NOTES)
        .where('targetType', '==', 'user')
        .where('targetId', '==', uid)
        .limit(NOTES_LIMIT)
        .get()
        .catch(() => null),
      this.db
        .collection(RIDES)
        .where('passengerId', '==', uid)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
    ]);
    const d = driverSnap.exists ? driverSnap.data()! : null;

    let authDisabled = false;
    try {
      authDisabled = (await this.auth.getUser(uid)).disabled;
    } catch {
      /* auth user may not exist */
    }

    return {
      uid,
      displayName:
        (typeof u.displayName === 'string' && u.displayName) ||
        (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
        uid.slice(0, 10),
      phone: unmask && typeof u.phoneNumber === 'string' ? u.phoneNumber : maskPhone(u.phoneNumber),
      email: unmask && typeof u.email === 'string' ? u.email : maskEmail(u.email),
      role: u.role ?? 'passenger',
      activeMode: u.activeMode ?? null,
      status: userStatus(u),
      joinedAt: u.createdAt instanceof Timestamp ? u.createdAt.toDate().toISOString() : null,
      lastUpdatedAt: u.updatedAt instanceof Timestamp ? u.updatedAt.toDate().toISOString() : null,
      profileComplete: u.profileComplete === true,
      authDisabled,
      flags: {
        banned: u.banned === true,
        bannedReason: u.bannedReason ?? null,
        isActive: u.isActive !== false,
        suspendedUntil:
          u.suspendedUntil instanceof Timestamp ? u.suspendedUntil.toDate().toISOString() : null,
        suspensionReason: u.suspensionReason ?? null,
        deactivatedAt:
          u.deactivatedAt instanceof Timestamp ? u.deactivatedAt.toDate().toISOString() : null,
        deactivationReason: u.deactivationReason ?? null,
      },
      driver: d
        ? {
            driverStatus: d.driverStatus ?? u.driverStatus ?? 'none',
            vehicleLabel: d.vehicle?.label ?? d.vehicleLabel ?? null,
            rating: typeof d.rating === 'number' ? d.rating : null,
          }
        : u.driverStatus
          ? { driverStatus: u.driverStatus, vehicleLabel: null, rating: null }
          : null,
      counts: { ridesAsPassenger },
      notes: (notesSnap?.docs ?? [])
        .map((n) => ({
          noteId: n.id,
          body: n.data().body ?? '',
          createdBy: n.data().createdBy ?? null,
          createdAt: n.data().createdAt ?? null,
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    };
  }

  /** GET /:uid/rides — passenger ride history with cursor pagination. */
  async rides(uid: string, opts: { cursor?: string; limit?: number }) {
    const ref = this.db.collection(USERS).doc(uid);
    if (!(await ref.get()).exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const limit = Math.min(opts.limit ?? 25, 50);
    let query = this.db
      .collection(RIDES)
      .where('passengerId', '==', uid)
      .orderBy('createdAt', 'desc')
      .orderBy('rideId', 'desc') as FirebaseFirestore.Query;
    if (opts.cursor) {
      const cur = await this.db.collection(RIDES).doc(opts.cursor).get();
      if (cur.exists) query = query.startAfter(cur);
    }
    const snap = await query.limit(limit + 1).get();
    const docs = snap.docs.slice(0, limit);
    return {
      rides: docs.map((d) => {
        const r = d.data();
        return {
          rideId: d.id,
          state: r.state ?? null,
          serviceType: r.serviceType ?? null,
          fareMinor: r.agreedFareMinor ?? null,
          currency: r.agreedFareCurrency ?? null,
          assignedDriverId: r.assignedDriverId ?? null,
          createdAt:
            typeof r.createdAt === 'string'
              ? r.createdAt
              : r.createdAt instanceof Timestamp
                ? r.createdAt.toDate().toISOString()
                : null,
        };
      }),
      nextCursor: snap.docs.length > limit ? docs[docs.length - 1].id : null,
    };
  }

  /** GET /:uid/activity — timeline from adminAuditLogs + registration (≤90d). */
  async activity(uid: string, opts: { days?: number }) {
    const ref = this.db.collection(USERS).doc(uid);
    const uSnap = await ref.get();
    if (!uSnap.exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const days = Math.min(Math.max(opts.days ?? 90, 1), 365);
    const cutoff = Date.now() - days * 86400_000;

    const logSnap = await this.db
      .collection(AUDIT)
      .where('targetId', '==', uid)
      .limit(200)
      .get()
      .catch(() => null);
    const events: Array<{
      type: 'admin_action' | 'registered';
      action: string | null;
      adminUid: string | null;
      reason: string | null;
      at: string | null;
    }> = (logSnap?.docs ?? [])
      .map((d) => {
        const a = d.data();
        const at =
          a.createdAt instanceof Timestamp
            ? a.createdAt.toDate().toISOString()
            : typeof a.createdAt === 'string'
              ? a.createdAt
              : null;
        return {
          type: 'admin_action' as const,
          action: a.action ?? null,
          adminUid: a.adminUid ?? a.actorUid ?? null,
          reason: a.reason ?? null,
          at,
        };
      })
      .filter((e) => e.at && Date.parse(e.at) >= cutoff);

    const created = uSnap.data()!.createdAt;
    if (created instanceof Timestamp && created.toMillis() >= cutoff) {
      events.push({
        type: 'registered' as const,
        action: 'user.registered',
        adminUid: null,
        reason: null,
        at: created.toDate().toISOString(),
      });
    }
    events.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return { activity: events.slice(0, ACTIVITY_LIMIT) };
  }

  /** GET /:uid/notes — adminUserNotes (targetType user). */
  async notes(uid: string) {
    const ref = this.db.collection(USERS).doc(uid);
    if (!(await ref.get()).exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const snap = await this.db
      .collection(NOTES)
      .where('targetType', '==', 'user')
      .where('targetId', '==', uid)
      .limit(NOTES_LIMIT)
      .get()
      .catch(() => null);
    return {
      notes: (snap?.docs ?? [])
        .map((n) => ({
          noteId: n.id,
          body: n.data().body ?? '',
          createdBy: n.data().createdBy ?? null,
          createdAt: n.data().createdAt ?? null,
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    };
  }

  /** POST /:uid/notes — append-only note (users.write). */
  async addNote(actorUid: string, uid: string, body: Record<string, unknown>) {
    const ref = this.db.collection(USERS).doc(uid);
    if (!(await ref.get()).exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (text.length < 1 || text.length > 2000) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'body is required (1–2000 chars).');
    }
    const noteRef = await this.db.collection(NOTES).add({
      targetType: 'user',
      targetId: uid,
      body: text,
      createdBy: actorUid,
      createdAt: new Date().toISOString(),
    });
    return {
      data: { noteId: noteRef.id },
      audit: {
        action: 'note.add',
        targetType: 'note' as const,
        targetId: uid,
      } satisfies AuditEntry,
    };
  }

  private async mutate(
    uid: string,
    auditAction: string,
    actorUid: string,
    update: Record<string, unknown>,
    authDisabled: boolean | null,
    extra?: { reason?: string; alsoDriver?: boolean },
  ): Promise<UserMutationResult> {
    await this.assertAllowedTarget(uid, actorUid);
    const ref = this.db.collection(USERS).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const before = userStatus(snap.data()!);

    await ref.set(update, { merge: true });
    if (authDisabled !== null) {
      try {
        await this.auth.updateUser(uid, { disabled: authDisabled });
      } catch {
        /* auth record may not exist */
      }
    }

    // Spec suspend body: alsoDriver — cascade suspension to the driver side.
    if (extra?.alsoDriver) {
      const dRef = this.db.collection(DRIVERS).doc(uid);
      const dSnap = await dRef.get();
      if (dSnap.exists) {
        await dRef.set(
          {
            driverStatus: 'suspended',
            availabilityState: 'offline',
            suspendedAt: FieldValue.serverTimestamp(),
            suspendedBy: actorUid,
          },
          { merge: true },
        );
        await ref.set({ driverStatus: 'suspended' }, { merge: true });
        await this.db
          .collection('geoDrivers')
          .doc(uid)
          .delete()
          .catch(() => {});
      }
    }

    const after = userStatus((await ref.get()).data()!);
    const data = {
      ...(await this.detail(uid)),
      unchanged: before === after && !extra?.alsoDriver,
    };
    return {
      data,
      audit: {
        action: auditAction,
        targetType: 'user',
        targetId: uid,
        previousState: { status: before },
        newState: { status: after },
        ...(extra?.reason ? { reason: extra.reason } : {}),
      },
    };
  }

  suspend(
    uid: string,
    actorUid: string,
    reason: string,
    opts?: { suspendedUntil?: string; days?: number; alsoDriver?: boolean },
  ) {
    if (!reason?.trim()) throw new OperatorError('VALIDATION_ERROR', 400, 'Suspension reason is required.');
    let until: Timestamp | null = null;
    if (opts?.suspendedUntil) {
      const ms = Date.parse(opts.suspendedUntil);
      if (!Number.isFinite(ms)) {
        throw new OperatorError('VALIDATION_ERROR', 400, 'suspendedUntil must be an ISO date.');
      }
      until = Timestamp.fromMillis(ms);
    } else if (typeof opts?.days === 'number' && opts.days > 0) {
      until = Timestamp.fromMillis(Date.now() + opts.days * 86400_000);
    }
    return this.mutate(uid, 'user.suspend', actorUid, {
      suspendedAt: FieldValue.serverTimestamp(),
      suspendedBy: actorUid,
      suspensionReason: reason.trim(),
      suspendedUntil: until,
    }, true, { reason: reason.trim(), alsoDriver: opts?.alsoDriver === true });
  }

  reactivate(uid: string, actorUid: string, reason?: string) {
    return this.mutate(uid, 'user.reactivate', actorUid, {
      suspendedAt: null,
      suspendedBy: null,
      suspensionReason: null,
      suspendedUntil: null,
      deactivatedAt: null,
      deactivatedBy: null,
      deactivationReason: null,
      isActive: true,
    }, false, reason ? { reason } : undefined);
  }

  async ban(
    uid: string,
    actorUid: string,
    reason: string,
    opts?: { acknowledgeActiveRide?: boolean },
  ) {
    if (!reason || reason.trim().length < 10) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'Ban reason must be at least 10 characters.');
    }
    if (!opts?.acknowledgeActiveRide) await this.assertNoActiveRide(uid);
    return this.mutate(uid, 'user.ban', actorUid, {
      banned: true,
      bannedReason: reason.trim(),
      bannedAt: FieldValue.serverTimestamp(),
      bannedBy: actorUid,
    }, true, { reason: reason.trim() });
  }

  unban(uid: string, actorUid: string, reason?: string) {
    return this.mutate(uid, 'user.unban', actorUid, {
      banned: false,
      bannedReason: null,
      bannedAt: null,
      bannedBy: null,
    }, false, reason ? { reason } : undefined);
  }

  async deactivate(
    uid: string,
    actorUid: string,
    reason: string,
    opts?: { acknowledgeActiveRide?: boolean },
  ) {
    if (!reason?.trim()) throw new OperatorError('VALIDATION_ERROR', 400, 'Deactivation reason is required.');
    if (!opts?.acknowledgeActiveRide) await this.assertNoActiveRide(uid);
    // D-10: soft-deactivation only — never a hard delete.
    return this.mutate(uid, 'user.deactivate', actorUid, {
      isActive: false,
      deactivatedAt: FieldValue.serverTimestamp(),
      deactivatedBy: actorUid,
      deactivationReason: reason.trim(),
    }, true, { reason: reason.trim() });
  }

  /** Password-reset email for users who have an email on their Auth record. */
  async resetAccess(uid: string, actorUid: string) {
    await this.assertAllowedTarget(uid, actorUid);
    const ref = this.db.collection(USERS).doc(uid);
    if (!(await ref.get()).exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    let email: string | null = null;
    try {
      email = (await this.auth.getUser(uid)).email ?? null;
    } catch {
      /* no auth record */
    }
    if (!email) {
      throw new OperatorError('NO_EMAIL', 422, 'This user has no email on file (phone-only account).');
    }
    const apiKey = process.env.ORA_ADMIN_WEB_API_KEY ?? 'AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ';
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }),
      },
    );
    if (!res.ok) throw new OperatorError('RESET_FAILED', 502, 'Could not send reset email.');
    return {
      data: { emailSent: true },
      audit: {
        action: 'user.reset_access',
        targetType: 'user' as const,
        targetId: uid,
      } satisfies AuditEntry,
    };
  }
}
