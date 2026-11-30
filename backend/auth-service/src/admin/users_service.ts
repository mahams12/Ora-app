import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';

const USERS = 'users';
const DRIVERS = 'drivers';
const RIDES = 'rides';
const USER_LIST_LIMIT = 50;
const USER_SCAN_LIMIT = 300;

type UserStatus = 'active' | 'suspended' | 'banned' | 'deactivated';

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
  joinedAt: string | null;
}

export class AdminUsersService {
  constructor(
    private readonly db: Firestore,
    private readonly auth: Auth,
  ) {}

  async list(opts: { role?: string; status?: string; q?: string; limit?: number }) {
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

    // Bounded unordered scan, in-memory filters (same approach as drivers list).
    const snap = await this.db.collection(USERS).limit(USER_SCAN_LIMIT).get();
    const q = (opts.q ?? '').trim().toLowerCase();
    let docs = snap.docs;
    if (opts.role && opts.role !== 'all') {
      docs = docs.filter((d) => (d.data().role ?? 'passenger') === opts.role);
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
        phone: maskPhone(u.phoneNumber),
        role: u.role ?? 'passenger',
        status: userStatus(u),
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
    return { items: items.slice(0, limit), stats };
  }

  async detail(uid: string) {
    const snap = await this.db.collection(USERS).doc(uid).get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'User not found.');
    const u = snap.data()!;

    const driverSnap = await this.db.collection(DRIVERS).doc(uid).get();
    const d = driverSnap.exists ? driverSnap.data()! : null;
    const ridesAsPassenger = await this.db
      .collection(RIDES)
      .where('passengerId', '==', uid)
      .count()
      .get()
      .then((s) => s.data().count)
      .catch(() => 0);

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
      phone: maskPhone(u.phoneNumber),
      email: maskEmail(u.email),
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
    };
  }

  private async mutate(
    uid: string,
    auditAction: string,
    actorUid: string,
    requestId: string,
    update: Record<string, unknown>,
    authDisabled: boolean | null,
    extra?: { reason?: string },
  ) {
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

    await this.db.collection('adminAuditLogs').add({
      action: auditAction,
      actorUid,
      targetType: 'user',
      targetId: uid,
      requestId,
      prevState: { status: before },
      nextState: { status: userStatus((await ref.get()).data()!), ...extra },
      createdAt: FieldValue.serverTimestamp(),
    });
    return this.detail(uid);
  }

  suspend(uid: string, actorUid: string, requestId: string, reason: string, days?: number) {
    if (!reason?.trim()) throw new OperatorError('VALIDATION_ERROR', 400, 'Suspension reason is required.');
    return this.mutate(uid, 'user.suspend', actorUid, requestId, {
      suspendedAt: FieldValue.serverTimestamp(),
      suspendedBy: actorUid,
      suspensionReason: reason.trim(),
      suspendedUntil: days ? Timestamp.fromMillis(Date.now() + days * 86400_000) : null,
    }, true, { reason: reason.trim() });
  }

  reactivate(uid: string, actorUid: string, requestId: string) {
    return this.mutate(uid, 'user.reactivate', actorUid, requestId, {
      suspendedAt: null,
      suspendedBy: null,
      suspensionReason: null,
      suspendedUntil: null,
      deactivatedAt: null,
      deactivatedBy: null,
      deactivationReason: null,
      isActive: true,
    }, false);
  }

  ban(uid: string, actorUid: string, requestId: string, reason: string) {
    if (!reason || reason.trim().length < 10) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'Ban reason must be at least 10 characters.');
    }
    return this.mutate(uid, 'user.ban', actorUid, requestId, {
      banned: true,
      bannedReason: reason.trim(),
      bannedAt: FieldValue.serverTimestamp(),
      bannedBy: actorUid,
    }, true, { reason: reason.trim() });
  }

  unban(uid: string, actorUid: string, requestId: string) {
    return this.mutate(uid, 'user.unban', actorUid, requestId, {
      banned: false,
      bannedReason: null,
      bannedAt: null,
      bannedBy: null,
    }, false);
  }

  deactivate(uid: string, actorUid: string, requestId: string, reason: string) {
    if (!reason?.trim()) throw new OperatorError('VALIDATION_ERROR', 400, 'Deactivation reason is required.');
    return this.mutate(uid, 'user.deactivate', actorUid, requestId, {
      isActive: false,
      deactivatedAt: FieldValue.serverTimestamp(),
      deactivatedBy: actorUid,
      deactivationReason: reason.trim(),
    }, true, { reason: reason.trim() });
  }

  /** Password-reset email for users who have an email on their Auth record. */
  async resetAccess(uid: string, actorUid: string, requestId: string) {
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
    await this.db.collection('adminAuditLogs').add({
      action: 'user.reset_access',
      actorUid,
      targetType: 'user',
      targetId: uid,
      requestId,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { emailSent: true };
  }
}
