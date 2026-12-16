import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';

/**
 * Shared marketplace vendor lifecycle (D-02, marketplace plan §2.2,
 * admin API spec §vendors 186–203).
 *
 * Single source of truth for vendor application status. Used by:
 *   - admin review mutations (src/admin/vendors_service.ts) — auth/audit
 *     stay in the Admin layer, transition legality lives here;
 *   - self-service vendor onboarding / resubmission (vendor_service.ts).
 *
 * Identity model (D-02):
 *   vendors/{uid}_{kind} — one vendor profile per user per kind;
 *   vendor roles NEVER live in users.role (breaks the driver gate).
 */

export const VENDOR_KINDS = ['rental', 'service', 'logistics'] as const;
export type VendorKind = (typeof VENDOR_KINDS)[number];

export type VendorApplicationStatus =
  | 'pending'
  | 'under_review'
  | 'info_requested'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type VendorReviewAction =
  | 'approve'
  | 'reject'
  | 'request_info'
  | 'reopen'
  | 'suspend'
  | 'reactivate';

export class VendorLifecycleError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'VendorLifecycleError';
  }
}

/** Legal source states per admin review transition (marketplace §2.2). */
export const VENDOR_REVIEW_SOURCE_STATES: Record<
  VendorReviewAction,
  VendorApplicationStatus[]
> = {
  approve: ['pending', 'under_review', 'info_requested'],
  reject: ['pending', 'under_review', 'info_requested'],
  request_info: ['pending', 'under_review'],
  reopen: ['rejected', 'info_requested'],
  suspend: ['approved'],
  reactivate: ['suspended'],
};

/** Fields a vendor resubmission clears from the last review cycle (D-16 semantics). */
export const VENDOR_RESUBMIT_REVIEW_FIELDS = [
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

/** expectedApplicationVersion is REQUIRED on all admin review mutations. */
export function requireVendorExpectedVersion(
  body: Record<string, unknown>,
): number {
  const v = body.expectedApplicationVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new VendorLifecycleError(
      'VALIDATION_ERROR',
      400,
      'expectedApplicationVersion is required (integer ≥ 1).',
    );
  }
  return v;
}

/** 409 STALE_APPLICATION_VERSION on mismatch. */
export function assertVendorApplicationVersion(
  doc: FirebaseFirestore.DocumentData,
  expected: number,
): void {
  const current =
    typeof doc.applicationVersion === 'number' ? doc.applicationVersion : 1;
  if (expected !== current) {
    throw new VendorLifecycleError(
      'STALE_APPLICATION_VERSION',
      409,
      `Application version mismatch (expected ${expected}, current ${current}). Refetch and retry.`,
    );
  }
}

/** 409 STATE_CONFLICT when the transition's source state is not allowed. */
export function assertVendorReviewSource(
  action: VendorReviewAction,
  current: VendorApplicationStatus,
): void {
  if (!VENDOR_REVIEW_SOURCE_STATES[action].includes(current)) {
    throw new VendorLifecycleError(
      'STATE_CONFLICT',
      409,
      `Cannot ${action.replace('_', '-')} a vendor application in state "${current}".`,
      { currentStatus: current },
    );
  }
}

/** Operator cannot review their own vendor application. */
export function assertNotSelfVendorReview(
  actorUid: string,
  ownerUid: string,
): void {
  if (actorUid === ownerUid) {
    throw new VendorLifecycleError(
      'SELF_ACTION_DENIED',
      403,
      'Operators cannot review their own vendor application.',
    );
  }
}

export function vendorDocId(ownerUid: string, kind: VendorKind): string {
  return `${ownerUid}_${kind}`;
}

export function parseVendorKind(raw: unknown): VendorKind | null {
  return typeof raw === 'string' &&
    (VENDOR_KINDS as readonly string[]).includes(raw)
    ? (raw as VendorKind)
    : null;
}

export function vendorStatusOf(
  doc: FirebaseFirestore.DocumentData,
): VendorApplicationStatus {
  const s = doc.status;
  return typeof s === 'string' ? (s as VendorApplicationStatus) : 'pending';
}

function statusEventRef(
  db: Firestore,
  vendorId: string,
): FirebaseFirestore.DocumentReference {
  return db
    .collection('vendors')
    .doc(vendorId)
    .collection('statusEvents')
    .doc();
}

/** Writes one vendors/{id}/statusEvents row inside the same transaction. */
export function writeVendorStatusEvent(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  vendorId: string,
  event: {
    from: VendorApplicationStatus | null;
    to: VendorApplicationStatus;
    actorUid: string;
    actorKind: 'vendor' | 'admin' | 'system';
    reason?: string;
    at: string;
    requestId?: string;
  },
): void {
  const doc: Record<string, unknown> = { ...event };
  for (const k of Object.keys(doc)) {
    if (doc[k] === undefined) delete doc[k];
  }
  tx.set(statusEventRef(db, vendorId), doc);
}

/**
 * Applies one admin review transition inside a Firestore transaction:
 * validates self-target + version + source state, then patches
 * vendors/{vendorId} and appends a statusEvents row atomically.
 */
export async function applyVendorReviewTransition(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  action: VendorReviewAction,
  actorUid: string,
  vendorId: string,
  nowIso: string,
  args: {
    reason?: string;
    note?: string;
    expectedApplicationVersion: number;
    requestId?: string;
  },
): Promise<{ ownerUid: string; from: VendorApplicationStatus }> {
  const vRef = db.collection('vendors').doc(vendorId);
  const snap = await tx.get(vRef);
  if (!snap.exists) {
    throw new VendorLifecycleError('NOT_FOUND', 404, 'Vendor not found.');
  }
  const doc = snap.data()!;
  const ownerUid = typeof doc.ownerUid === 'string' ? doc.ownerUid : '';
  const from = vendorStatusOf(doc);
  // Logistics partners dispatch off users/{uid}.vendorApplications.cargo —
  // the vendors doc is the review surface only, so every transition must
  // mirror onto the user doc in the same transaction.
  const isLogistics = doc.kind === 'logistics';
  const uRef = isLogistics ? db.collection('users').doc(ownerUid) : null;
  const uSnap = uRef ? await tx.get(uRef) : null;

  assertNotSelfVendorReview(actorUid, ownerUid);
  assertVendorApplicationVersion(doc, args.expectedApplicationVersion);
  assertVendorReviewSource(action, from);

  const review = { reviewedBy: actorUid, reviewedAt: nowIso };
  let patch: Record<string, unknown>;
  switch (action) {
    case 'approve': {
      // Services module: approving the registration approves the categories
      // the provider selected with it — they become the listing-creation
      // permission set. Kind-agnostic: only service vendors carry the field.
      const requested = Array.isArray(doc.serviceCategories)
        ? (doc.serviceCategories as unknown[]).filter(
            (c): c is string => typeof c === 'string',
          )
        : [];
      patch = {
        status: 'approved',
        approvedBy: actorUid,
        approvedAt: nowIso,
        ...review,
        ...(args.note ? { reviewNote: args.note.slice(0, 500) } : {}),
        ...(requested.length > 0
          ? {
              approvedCategories: [
                ...new Set([
                  ...(Array.isArray(doc.approvedCategories)
                    ? (doc.approvedCategories as unknown[]).filter(
                        (c): c is string => typeof c === 'string',
                      )
                    : []),
                  ...requested,
                ]),
              ],
            }
          : {}),
        updatedAt: nowIso,
      };
      break;
    }
    case 'reject':
      patch = {
        status: 'rejected',
        rejectionReason: (args.reason ?? '').slice(0, 500),
        ...review,
        canResubmit: true,
        updatedAt: nowIso,
      };
      break;
    case 'request_info':
      patch = {
        status: 'info_requested',
        infoRequestNote: (args.note ?? '').slice(0, 500),
        infoRequestedAt: nowIso,
        ...review,
        updatedAt: nowIso,
      };
      break;
    case 'reopen':
      patch = {
        status: 'pending',
        reopenedBy: actorUid,
        reopenedAt: nowIso,
        updatedAt: nowIso,
      };
      break;
    case 'suspend':
      patch = {
        status: 'suspended',
        suspendedBy: actorUid,
        suspendedAt: nowIso,
        suspensionReason: (args.reason ?? '').slice(0, 500),
        updatedAt: nowIso,
      };
      break;
    case 'reactivate':
      patch = {
        status: 'approved',
        reactivatedBy: actorUid,
        reactivatedAt: nowIso,
        suspendedBy: FieldValue.delete(),
        suspendedAt: FieldValue.delete(),
        suspensionReason: FieldValue.delete(),
        updatedAt: nowIso,
      };
      break;
  }
  tx.update(vRef, patch);
  if (uRef && uSnap?.exists) {
    const to = patch.status as VendorApplicationStatus;
    const u = uSnap.data()!;
    const grantsAccess = to === 'approved';
    if (grantsAccess) {
      // Same mutual-exclusivity gate as submit: an approved driver cannot
      // hold logistics-partner access (and vice versa).
      const driverApproved =
        u.role === 'driver' && u.driverStatus === 'approved';
      if (driverApproved || u.operatingRole === 'driver') {
        throw new VendorLifecycleError(
          'STATE_CONFLICT',
          409,
          'Driver and logistics partner roles are mutually exclusive. ' +
            'This account already operates as a driver.',
        );
      }
    }
    tx.update(uRef, {
      'vendorApplications.cargo.status': to,
      operatingRole: grantsAccess
        ? 'logistics_partner'
        : FieldValue.delete(),
      updatedAt: nowIso,
    });
  }
  writeVendorStatusEvent(db, tx, vendorId, {
    from,
    to: patch.status as VendorApplicationStatus,
    actorUid,
    actorKind: 'admin',
    reason: args.reason ?? args.note,
    at: nowIso,
    requestId: args.requestId,
  });
  return { ownerUid, from };
}
