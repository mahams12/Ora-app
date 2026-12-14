import type { Firestore } from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import { serviceCategoryIds } from './catalogue/catalogue.js';
import { writeAdminNotification } from '../admin/notifications.js';

/**
 * Services category access — additional categories beyond the registration
 * set require a separate admin-approved request. Collection is independent
 * of anything rental: services permissions never share rental state.
 */
export const CATEGORY_REQUESTS = 'serviceCategoryRequests';

export interface CategoryAccessRequest {
  requestId: string;
  vendorId: string;
  ownerUid: string;
  categoryIds: string[];
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

function err(code: string, status: number, message: string): never {
  throw new RideDomainError(code, status, message);
}

function nowIso(): string {
  return new Date().toISOString();
}

export function publicCategoryRequest(r: CategoryAccessRequest) {
  return {
    requestId: r.requestId,
    vendorId: r.vendorId,
    categoryIds: r.categoryIds,
    status: r.status,
    rejectionReason: r.rejectionReason,
    reviewedAt: r.reviewedAt,
    version: r.version,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

interface VendorDoc {
  ownerUid: string;
  status: string;
  displayName?: string;
  approvedCategories?: string[];
}

async function loadApprovedVendor(
  db: Firestore,
  uid: string,
): Promise<VendorDoc & { vendorId: string }> {
  const vendorId = `${uid}_service`;
  const snap = await db.collection('vendors').doc(vendorId).get();
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No services provider profile exists for this account.');
  }
  const vendor = snap.data() as VendorDoc;
  if (vendor.status !== 'approved') {
    err('VENDOR_NOT_APPROVED', 403, 'Only approved services providers can request category access.');
  }
  return { vendorId, ...vendor };
}

function parseCategoryIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 11) {
    err('VALIDATION_ERROR', 400, 'categoryIds must be a list of 1–11 category ids.');
  }
  const valid = new Set(serviceCategoryIds());
  const out: string[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== 'string' || !valid.has(item)) {
      err('VALIDATION_ERROR', 400, `Unknown service category id '${String(item)}'.`);
    }
    out.push(item as string);
  }
  return [...new Set(out)];
}

/**
 * Vendor files a category-access request. Categories already approved or
 * already pending are rejected up front so the admin queue stays honest —
 * a request must represent genuinely new access.
 */
export async function createCategoryRequest(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
): Promise<CategoryAccessRequest> {
  const categoryIds = parseCategoryIds(body.categoryIds);
  const vendor = await loadApprovedVendor(db, uid);
  const approved = new Set(
    Array.isArray(vendor.approvedCategories) ? vendor.approvedCategories : [],
  );
  const alreadyApproved = categoryIds.filter((c) => approved.has(c));
  if (alreadyApproved.length > 0) {
    err(
      'STATE_CONFLICT',
      409,
      `Categories already approved: ${alreadyApproved.join(', ')}.`,
    );
  }
  const pendingSnap = await db
    .collection(CATEGORY_REQUESTS)
    .where('vendorId', '==', vendor.vendorId)
    .where('status', '==', 'pending')
    .get();
  const pendingSet = new Set(
    pendingSnap.docs.flatMap(
      (d) => (d.data() as CategoryAccessRequest).categoryIds,
    ),
  );
  const alreadyPending = categoryIds.filter((c) => pendingSet.has(c));
  if (alreadyPending.length > 0) {
    err(
      'STATE_CONFLICT',
      409,
      `A pending request already covers: ${alreadyPending.join(', ')}.`,
    );
  }
  const ref = db.collection(CATEGORY_REQUESTS).doc();
  const request: CategoryAccessRequest = {
    requestId: ref.id,
    vendorId: vendor.vendorId,
    ownerUid: uid,
    categoryIds,
    status: 'pending',
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await ref.set(request);
  await writeAdminNotification(db, {
    type: 'service_category_access_requested',
    module: 'services',
    targetId: ref.id,
    title: `Category access requested — ${vendor.displayName ?? vendor.vendorId}`,
  });
  return request;
}

export async function listMyCategoryRequests(
  db: Firestore,
  uid: string,
): Promise<CategoryAccessRequest[]> {
  const snap = await db
    .collection(CATEGORY_REQUESTS)
    .where('ownerUid', '==', uid)
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();
  return snap.docs.map((d) => d.data() as CategoryAccessRequest);
}

export async function adminListCategoryRequests(
  db: Firestore,
  status?: string,
): Promise<CategoryAccessRequest[]> {
  let q = db
    .collection(CATEGORY_REQUESTS)
    .orderBy('createdAt', 'desc')
    .limit(100) as FirebaseFirestore.Query;
  if (status) {
    q = db
      .collection(CATEGORY_REQUESTS)
      .where('status', '==', status)
      .orderBy('createdAt', 'desc')
      .limit(100);
  }
  const snap = await q.get();
  return snap.docs.map((d) => d.data() as CategoryAccessRequest);
}

/**
 * Admin approve/reject — atomic with the vendor's approvedCategories patch
 * on approval. Re-approving is a state conflict (version guard catches
 * concurrent admin double-action).
 */
export async function adminReviewCategoryRequest(
  db: Firestore,
  adminUid: string,
  requestId: string,
  action: 'approve' | 'reject',
  input: { expectedVersion: number; reason?: string },
): Promise<CategoryAccessRequest> {
  if (!Number.isFinite(input.expectedVersion)) {
    err('VALIDATION_ERROR', 400, 'expectedVersion is required.');
  }
  if (action === 'reject' && (!input.reason || input.reason.trim().length < 3)) {
    err('VALIDATION_ERROR', 400, 'A reason (3+ characters) is required.');
  }
  return db.runTransaction(async (tx) => {
    const ref = db.collection(CATEGORY_REQUESTS).doc(requestId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('NOT_FOUND', 404, 'Category request not found.');
    const cur = snap.data() as CategoryAccessRequest;
    if (cur.version !== input.expectedVersion) {
      err('STALE_REQUEST_VERSION', 409, 'Request was modified; refresh and retry.');
    }
    if (cur.status !== 'pending') {
      err('STATE_CONFLICT', 409, `Cannot review a request in '${cur.status}'.`);
    }
    const patch: Partial<CategoryAccessRequest> = {
      reviewedBy: adminUid,
      reviewedAt: nowIso(),
      version: cur.version + 1,
      updatedAt: nowIso(),
    };
    if (action === 'approve') {
      const vRef = db.collection('vendors').doc(cur.vendorId);
      const vSnap = await tx.get(vRef);
      if (!vSnap.exists) err('VENDOR_NOT_FOUND', 404, 'Vendor not found.');
      const vendor = vSnap.data() as VendorDoc;
      if (vendor.status !== 'approved') {
        err('STATE_CONFLICT', 409, 'Cannot grant categories while the provider is not approved.');
      }
      const existing = Array.isArray(vendor.approvedCategories)
        ? vendor.approvedCategories
        : [];
      tx.update(vRef, {
        approvedCategories: [...new Set([...existing, ...cur.categoryIds])],
        updatedAt: nowIso(),
      });
      patch.status = 'approved';
    } else {
      patch.status = 'rejected';
      patch.rejectionReason = input.reason!.trim();
    }
    const next = { ...cur, ...patch } as CategoryAccessRequest;
    tx.set(ref, next);
    return next;
  });
}
