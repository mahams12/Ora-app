import type { Firestore } from 'firebase-admin/firestore';

/**
 * Shared driver-application lifecycle (D-03, API spec §3.2).
 *
 * The transition/business-rule layer for driver application status. Used by:
 *   - admin review mutations (src/admin/drivers_service.ts) — auth/audit
 *     stay in the Admin layer, transition legality lives here;
 *   - self-service onboarding resubmission (driver_onboarding_service.ts).
 *
 * Status model (D-11, two fields):
 *   drivers.driverStatus — authoritative application/review state
 *   users.driverStatus   — capability mirror the app reads
 */

export type DriverApplicationStatus =
  | 'none'
  | 'pending'
  | 'under_review'
  | 'info_requested'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type ReviewAction = 'approve' | 'reject' | 'request_info' | 'reopen';

export class DriverLifecycleError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriverLifecycleError';
  }
}

/** API spec §3.2 — legal source states per review transition. */
export const REVIEW_SOURCE_STATES: Record<ReviewAction, DriverApplicationStatus[]> = {
  approve: ['pending', 'under_review', 'info_requested'],
  reject: ['pending', 'under_review', 'info_requested'],
  request_info: ['pending', 'under_review'],
  reopen: ['rejected', 'info_requested'],
};

/** Fields a driver resubmission clears from the last review cycle (D-16). */
export const RESUBMIT_REVIEW_FIELDS = [
  'rejectionReason',
  'infoRequestNote',
  'infoRequestedAt',
  'reviewedBy',
  'reviewedAt',
  'canResubmit',
  'reopenedBy',
  'reopenedAt',
  'reviewNote',
] as const;

/** API spec §3.2 — expectedApplicationVersion is REQUIRED on all review mutations. */
export function requireExpectedApplicationVersion(
  body: Record<string, unknown>,
): number {
  const v = body.expectedApplicationVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new DriverLifecycleError(
      'VALIDATION_ERROR',
      400,
      'expectedApplicationVersion is required (integer ≥ 1).',
    );
  }
  return v;
}

/** 409 STALE_APPLICATION_VERSION on mismatch (spec §3.2). */
export function assertApplicationVersion(
  doc: FirebaseFirestore.DocumentData,
  expected: number,
): void {
  const current =
    typeof doc.applicationVersion === 'number' ? doc.applicationVersion : 1;
  if (expected !== current) {
    throw new DriverLifecycleError(
      'STALE_APPLICATION_VERSION',
      409,
      `Application version mismatch (expected ${expected}, current ${current}). Refetch and retry.`,
    );
  }
}

/** 409 STATE_CONFLICT when the transition's source state is not allowed. */
export function assertReviewSource(
  action: ReviewAction,
  current: DriverApplicationStatus,
): void {
  if (!REVIEW_SOURCE_STATES[action].includes(current)) {
    throw new DriverLifecycleError(
      'STATE_CONFLICT',
      409,
      `Cannot ${action.replace('_', '-')} an application in state "${current}".`,
    );
  }
}

/** API spec §3.2 — operator cannot review their own uid. */
export function assertNotSelfReview(actorUid: string, driverId: string): void {
  if (actorUid === driverId) {
    throw new DriverLifecycleError(
      'SELF_ACTION_DENIED',
      403,
      'Operators cannot review their own driver application.',
    );
  }
}

function currentStatus(doc: FirebaseFirestore.DocumentData): DriverApplicationStatus {
  const s = doc.driverStatus;
  return typeof s === 'string' ? (s as DriverApplicationStatus) : 'none';
}

/**
 * Applies one review transition inside a Firestore transaction: validates
 * version + source state, then patches drivers/{uid} and users/{uid}
 * atomically per the spec's two-field model (D-11).
 */
export async function applyReviewTransition(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  action: ReviewAction,
  actorUid: string,
  driverId: string,
  nowIso: string,
  args: { reason?: string; note?: string; expectedApplicationVersion: number },
): Promise<void> {
  const dRef = db.collection('drivers').doc(driverId);
  const uRef = db.collection('users').doc(driverId);
  const snap = await tx.get(dRef);
  if (!snap.exists) {
    throw new DriverLifecycleError('NOT_FOUND', 404, 'Driver not found.');
  }
  const doc = snap.data()!;
  assertNotSelfReview(actorUid, driverId);
  assertApplicationVersion(doc, args.expectedApplicationVersion);
  assertReviewSource(action, currentStatus(doc));

  const review = { reviewedBy: actorUid, reviewedAt: nowIso };
  let driverPatch: Record<string, unknown>;
  let userPatch: Record<string, unknown>;
  switch (action) {
    case 'approve':
      driverPatch = {
        driverStatus: 'approved',
        approvedBy: actorUid,
        approvedAt: nowIso,
        ...review,
        ...(args.note ? { reviewNote: args.note.slice(0, 500) } : {}),
        updatedAt: nowIso,
      };
      userPatch = {
        driverStatus: 'approved',
        role: 'driver',
        driverApprovalSource: 'admin',
        updatedAt: nowIso,
      };
      break;
    case 'reject':
      driverPatch = {
        driverStatus: 'rejected',
        rejectionReason: (args.reason ?? '').slice(0, 500),
        ...review,
        canResubmit: true,
        updatedAt: nowIso,
      };
      userPatch = { driverStatus: 'none', updatedAt: nowIso };
      break;
    case 'request_info':
      driverPatch = {
        driverStatus: 'info_requested',
        infoRequestNote: (args.note ?? '').slice(0, 500),
        infoRequestedAt: nowIso,
        ...review,
        updatedAt: nowIso,
      };
      userPatch = { driverStatus: 'pending', updatedAt: nowIso };
      break;
    case 'reopen':
      driverPatch = {
        driverStatus: 'pending',
        reopenedBy: actorUid,
        reopenedAt: nowIso,
        updatedAt: nowIso,
      };
      userPatch = { driverStatus: 'pending', updatedAt: nowIso };
      break;
  }
  tx.update(dRef, driverPatch);
  tx.set(uRef, userPatch, { merge: true });
}
