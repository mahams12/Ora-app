import type { Firestore } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';

const USERS = 'users';
const DRIVERS = 'drivers';
const RIDES = 'rides';

const DRIVER_LIST_LIMIT = 50;
const APPLICATION_QUEUE_LIMIT = 50;

/**
 * Review lifecycle lives on drivers.driverStatus (authoritative for admin
 * queues) — but that field is NEW: docs written before the admin module only
 * carry users.driverStatus. effectiveStatus() falls back so pre-existing
 * drivers render correctly; every admin mutation writes BOTH fields
 * atomically going forward (transition table, data model §2.2).
 */
type EffectiveStatus =
  | 'pending'
  | 'under_review'
  | 'info_requested'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'none';

function effectiveStatus(
  driver: FirebaseFirestore.DocumentData | undefined,
  user: FirebaseFirestore.DocumentData | undefined,
): EffectiveStatus {
  const d = typeof driver?.driverStatus === 'string' ? driver.driverStatus : null;
  if (d) return d as EffectiveStatus;
  const u = typeof user?.driverStatus === 'string' ? user.driverStatus : null;
  if (u === 'approved' || u === 'pending' || u === 'suspended') return u;
  return 'none';
}

function maskPhone(phone: unknown, unmask: boolean): string | null {
  if (typeof phone !== 'string' || !phone) return null;
  if (unmask) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return `•••${digits.slice(-4)}`;
}

export interface DriverDirectoryItem {
  driverId: string;
  fullName: string;
  phone: string | null;
  homeCity: string;
  vehicleLabel: string;
  status: EffectiveStatus;
  availabilityState: string;
  rating: number | null;
  submittedAt: string | null;
}

export interface DriverDirectoryResult {
  drivers: DriverDirectoryItem[];
  stats: {
    total: number;
    approved: number;
    underReview: number;
    suspended: number;
  };
  nextCursor: string | null;
}

function vehicleLabel(d: FirebaseFirestore.DocumentData | undefined): string {
  const v = d?.vehicle;
  if (!v || typeof v !== 'object') return '—';
  const parts = [v.make, v.model, v.year].filter(
    (x) => typeof x === 'string' || typeof x === 'number',
  );
  return parts.length ? parts.join(' ') : '—';
}

export class AdminDriversService {
  constructor(private readonly db: Firestore) {}

  private async usersFor(ids: string[]) {
    const map = new Map<string, FirebaseFirestore.DocumentData>();
    if (ids.length === 0) return map;
    const refs = ids.map((id) => this.db.collection(USERS).doc(id));
    const snaps = await this.db.getAll(...refs);
    for (const s of snaps) if (s.exists) map.set(s.id, s.data()!);
    return map;
  }

  /** Directory + stats. Filters: status (effective), q (fullName prefix or uid). */
  async list(opts: {
    status?: string;
    q?: string;
    limit?: number;
  }): Promise<DriverDirectoryResult> {
    const limit = Math.min(opts.limit ?? DRIVER_LIST_LIMIT, 100);
    const unmask = false; // callers pass unmask only for PII paths

    const [driversCount, usersWithStatus, approved, pending, infoReq, suspended] = await Promise.all([
      this.db.collection(DRIVERS).count().get().then((s) => s.data().count),
      this.db
        .collection(USERS)
        .where('driverStatus', 'in', ['approved', 'pending', 'suspended', 'rejected'])
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'approved')
        .count()
        .get()
        .then((s) => s.data().count),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'pending')
        .count()
        .get()
        .then((s) => s.data().count),
      this.db
        .collection(DRIVERS)
        .where('driverStatus', '==', 'info_requested')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'suspended')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
    ]);

    // Directory lists drivers-docs ∪ users-with-status, so total must cover both sides.
    const total = Math.max(driversCount, usersWithStatus);

    let snap: FirebaseFirestore.QuerySnapshot;
    if (opts.q && opts.q.trim()) {
      const q = opts.q.trim();
      // exact uid match first
      const byId = await this.db.collection(DRIVERS).doc(q).get();
      if (byId.exists) {
        snap = { docs: [byId], size: 1 } as unknown as FirebaseFirestore.QuerySnapshot;
      } else {
        snap = await this.db
          .collection(DRIVERS)
          .where('fullName', '>=', q)
          .where('fullName', '<=', q + '')
          .limit(limit)
          .get();
      }
    } else if (opts.status && opts.status !== 'all') {
      // Prefer authoritative drivers.driverStatus; pending also matches
      // users.driverStatus for pre-migration docs.
      if (opts.status === 'pending') {
        snap = await this.db
          .collection(USERS)
          .where('driverStatus', '==', 'pending')
          .limit(limit)
          .get();
        // docs here are users — map through driver docs below
        const ids = snap.docs.map((d) => d.id);
        const userMap = new Map<string, FirebaseFirestore.DocumentData>(
          snap.docs.map((d) => [d.id, d.data()]),
        );
        const driverRefs = ids.map((id) => this.db.collection(DRIVERS).doc(id));
        const driverSnaps = ids.length ? await this.db.getAll(...driverRefs) : [];
        const drivers: DriverDirectoryItem[] = driverSnaps
          .filter((s) => s.exists)
          .map((s) => {
            const d = s.data()!;
            const u = userMap.get(s.id);
            return {
              driverId: s.id,
              fullName: d.fullName ?? u?.displayName ?? '—',
              phone: maskPhone(u?.phoneNumber, unmask),
              homeCity: d.homeCity ?? '—',
              vehicleLabel: vehicleLabel(d),
              status: effectiveStatus(d, u),
              availabilityState: d.availabilityState ?? 'offline',
              rating: typeof d.rating === 'number' ? d.rating : null,
              submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
            };
          });
        return {
          drivers,
          stats: {
            total,
            approved,
            underReview: pending + infoReq,
            suspended,
          },
          nextCursor: null,
        };
      }
      snap = await this.db
        .collection(DRIVERS)
        .where('driverStatus', '==', opts.status)
        .limit(limit)
        .get()
        .catch(() => ({ docs: [], size: 0 } as unknown as FirebaseFirestore.QuerySnapshot));
      // Fallback: statuses living only on users (approved/suspended pre-migration)
      if (
        snap.size === 0 &&
        (opts.status === 'approved' || opts.status === 'suspended')
      ) {
        const userSnap = await this.db
          .collection(USERS)
          .where('driverStatus', '==', opts.status)
          .where('role', '==', 'driver')
          .limit(limit)
          .get();
        const ids = userSnap.docs.map((d) => d.id);
        const userMap = new Map(
          userSnap.docs.map((d) => [d.id, d.data()]),
        );
        const driverSnaps = ids.length
          ? await this.db.getAll(...ids.map((id) => this.db.collection(DRIVERS).doc(id)))
          : [];
        const drivers = driverSnaps
          .filter((s) => s.exists)
          .map((s) => {
            const d = s.data()!;
            const u = userMap.get(s.id);
            return {
              driverId: s.id,
              fullName: d.fullName ?? u?.displayName ?? '—',
              phone: maskPhone(u?.phoneNumber, unmask),
              homeCity: d.homeCity ?? '—',
              vehicleLabel: vehicleLabel(d),
              status: effectiveStatus(d, u),
              availabilityState: d.availabilityState ?? 'offline',
              rating: typeof d.rating === 'number' ? d.rating : null,
              submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
            };
          });
        return {
          drivers,
          stats: { total, approved, underReview: pending + infoReq, suspended },
          nextCursor: null,
        };
      }
    } else {
      snap = await this.db
        .collection(DRIVERS)
        .limit(limit)
        .get();
    }

    const ids = snap.docs.map((d) => d.id);
    const userMap = await this.usersFor(ids);
    const drivers: DriverDirectoryItem[] = snap.docs.map((doc) => {
      const d = doc.data();
      const u = userMap.get(doc.id);
      return {
        driverId: doc.id,
        fullName: typeof d.fullName === 'string' ? d.fullName : (u?.displayName ?? '—'),
        phone: maskPhone(u?.phoneNumber, unmask),
        homeCity: d.homeCity ?? '—',
        vehicleLabel: vehicleLabel(d),
        status: effectiveStatus(d, u),
        availabilityState: d.availabilityState ?? 'offline',
        rating: typeof d.rating === 'number' ? d.rating : null,
        submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
      };
    });

    return {
      drivers,
      stats: { total, approved, underReview: pending + infoReq, suspended },
      nextCursor: null,
    };
  }

  /** Review queue: applications awaiting a decision, oldest first. */
  async applications(): Promise<DriverDirectoryItem[]> {
    const queued = new Map<string, FirebaseFirestore.DocumentData>();
    const userMap = new Map<string, FirebaseFirestore.DocumentData>();

    // New-field queue (authoritative)
    const dSnap = await this.db
      .collection(DRIVERS)
      .where('driverStatus', 'in', ['pending', 'under_review', 'info_requested'])
      .limit(APPLICATION_QUEUE_LIMIT)
      .get()
      .catch(() => null);
    const dIds: string[] = [];
    if (dSnap) {
      for (const doc of dSnap.docs) {
        queued.set(doc.id, doc.data());
        dIds.push(doc.id);
      }
    }

    // Pre-migration queue: users.pending whose drivers doc lacks the field
    const uSnap = await this.db
      .collection(USERS)
      .where('driverStatus', '==', 'pending')
      .limit(APPLICATION_QUEUE_LIMIT)
      .get();
    const extraIds = uSnap.docs.map((d) => d.id).filter((id) => !queued.has(id));
    if (extraIds.length) {
      const snaps = await this.db.getAll(
        ...extraIds.map((id) => this.db.collection(DRIVERS).doc(id)),
      );
      for (const s of snaps) {
        if (s.exists) queued.set(s.id, s.data()!);
        userMap.set(s.id, uSnap.docs.find((d) => d.id === s.id)?.data() ?? {});
      }
    }
    for (const d of uSnap.docs) {
      if (!userMap.has(d.id)) userMap.set(d.id, d.data());
    }
    if (dIds.length) {
      const uSnaps = await this.db.getAll(
        ...dIds.map((id) => this.db.collection(USERS).doc(id)),
      );
      for (const s of uSnaps) if (s.exists) userMap.set(s.id, s.data()!);
    }

    const items = [...queued.entries()].map(([id, d]) => ({
      driverId: id,
      fullName:
        typeof d.fullName === 'string'
          ? d.fullName
          : (userMap.get(id)?.displayName ?? '—'),
      phone: maskPhone(userMap.get(id)?.phoneNumber, false),
      homeCity: d.homeCity ?? '—',
      vehicleLabel: vehicleLabel(d),
      status: effectiveStatus(d, userMap.get(id)),
      availabilityState: d.availabilityState ?? 'offline',
      rating: typeof d.rating === 'number' ? d.rating : null,
      submittedAt: d.onboardingSubmittedAt ?? userMap.get(id)?.createdAt ?? null,
    }));
    items.sort((a, b) =>
      (a.submittedAt ?? '') < (b.submittedAt ?? '') ? -1 : 1,
    );
    return items.slice(0, APPLICATION_QUEUE_LIMIT);
  }

  /** Driver detail (360): profile + status + vehicle + review fields + counts. */
  async detail(driverId: string, unmaskPii: boolean) {
    const [dSnap, uSnap, ridesCount, completedCount] = await Promise.all([
      this.db.collection(DRIVERS).doc(driverId).get(),
      this.db.collection(USERS).doc(driverId).get(),
      this.db
        .collection(RIDES)
        .where('driverId', '==', driverId)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(RIDES)
        .where('driverId', '==', driverId)
        .where('state', '==', 'RIDE_COMPLETED')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
    ]);
    if (!dSnap.exists && !uSnap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    }
    const d = dSnap.exists ? dSnap.data()! : {};
    const u = uSnap.exists ? uSnap.data()! : {};
    const docs = (d.documents ?? {}) as Record<string, unknown>;
    return {
      driverId,
      fullName: d.fullName ?? u.displayName ?? '—',
      phone: maskPhone(u.phoneNumber, unmaskPii),
      email: unmaskPii && typeof u.email === 'string' ? u.email : null,
      homeCity: d.homeCity ?? '—',
      status: effectiveStatus(d, u),
      availabilityState: d.availabilityState ?? 'offline',
      rating: typeof d.rating === 'number' ? d.rating : null,
      totalRides: ridesCount,
      completedRides: completedCount,
      applicationVersion:
        typeof d.applicationVersion === 'number' ? d.applicationVersion : 1,
      vehicle: d.vehicle ?? null,
      documents: unmaskPii
        ? {
            cnicNumber: docs.cnicNumber ?? null,
            licenseNumber: docs.licenseNumber ?? null,
            licenseExpiry: docs.licenseExpiry ?? null,
          }
        : {
            cnicNumber: docs.cnicNumber ? '•••••' : null,
            licenseNumber: docs.licenseNumber ? '•••••' : null,
            licenseExpiry: docs.licenseExpiry ?? null,
          },
      review: {
        submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
        approvedBy: d.approvedBy ?? null,
        approvedAt: d.approvedAt ?? null,
        rejectionReason: d.rejectionReason ?? null,
        infoRequestNote: d.infoRequestNote ?? null,
        reviewedBy: d.reviewedBy ?? null,
        reviewedAt: d.reviewedAt ?? null,
        suspensionReason: d.suspensionReason ?? null,
        suspendedAt: d.suspendedAt ?? null,
      },
      createdAt: d.createdAt ?? null,
      updatedAt: d.updatedAt ?? null,
    };
  }

  /** Shared version guard for review mutations. */
  private assertVersion(
    doc: FirebaseFirestore.DocumentData,
    expected: unknown,
  ): void {
    const current =
      typeof doc.applicationVersion === 'number' ? doc.applicationVersion : 1;
    if (expected !== undefined && expected !== null && expected !== current) {
      throw new OperatorError(
        'VERSION_CONFLICT',
        409,
        `Application version mismatch (expected ${expected}, current ${current}). Refresh and retry.`,
      );
    }
  }

  private async txUpdate(
    driverId: string,
    driverPatch: Record<string, unknown>,
    userPatch: Record<string, unknown>,
  ) {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const uRef = this.db.collection(USERS).doc(driverId);
    await this.db.runTransaction(async (tx) => {
      const dSnap = await tx.get(dRef);
      if (dSnap.exists) tx.update(dRef, driverPatch);
      else tx.set(dRef, driverPatch);
      tx.set(uRef, userPatch, { merge: true });
    });
  }

  async approve(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    this.assertVersion(snap.data()!, body.expectedApplicationVersion);
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'approved',
        approvedBy: actorUid,
        approvedAt: nowIso,
        reviewedBy: actorUid,
        reviewedAt: nowIso,
        ...(typeof body.note === 'string' && body.note.trim()
          ? { reviewNote: body.note.trim().slice(0, 500) }
          : {}),
        updatedAt: nowIso,
      },
      {
        driverStatus: 'approved',
        role: 'driver',
        driverApprovalSource: 'admin',
        updatedAt: nowIso,
      },
    );
  }

  async reject(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const reason =
      typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'reason is required (min 3 chars).',
      );
    }
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    this.assertVersion(snap.data()!, body.expectedApplicationVersion);
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'rejected',
        rejectionReason: reason.slice(0, 500),
        reviewedBy: actorUid,
        reviewedAt: nowIso,
        canResubmit: true,
        updatedAt: nowIso,
      },
      { driverStatus: 'none', updatedAt: nowIso },
    );
  }

  async requestInfo(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (note.length < 3) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'note is required (min 3 chars).',
      );
    }
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    this.assertVersion(snap.data()!, body.expectedApplicationVersion);
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'info_requested',
        infoRequestNote: note.slice(0, 500),
        infoRequestedAt: nowIso,
        reviewedBy: actorUid,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      },
      { driverStatus: 'pending', updatedAt: nowIso },
    );
  }

  async reopen(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    const cur = snap.data()!;
    this.assertVersion(cur, body.expectedApplicationVersion);
    const st = cur.driverStatus;
    if (st !== 'rejected' && st !== 'info_requested') {
      throw new OperatorError(
        'INVALID_STATE',
        409,
        `Cannot reopen an application in state "${st ?? 'unknown'}".`,
      );
    }
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'pending',
        reopenedBy: actorUid,
        reopenedAt: nowIso,
        updatedAt: nowIso,
      },
      { driverStatus: 'pending', updatedAt: nowIso },
    );
  }

  async suspend(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const reason =
      typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'reason is required (min 3 chars).',
      );
    }
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'suspended',
        suspensionReason: reason.slice(0, 500),
        suspendedBy: actorUid,
        suspendedAt: nowIso,
        availabilityState: 'offline',
        updatedAt: nowIso,
      },
      { driverStatus: 'suspended', updatedAt: nowIso },
    );
  }

  async reactivate(actorUid: string, driverId: string): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    const nowIso = new Date().toISOString();
    await this.txUpdate(
      driverId,
      {
        driverStatus: 'approved',
        reactivatedBy: actorUid,
        reactivatedAt: nowIso,
        updatedAt: nowIso,
      },
      { driverStatus: 'approved', updatedAt: nowIso },
    );
  }
}
