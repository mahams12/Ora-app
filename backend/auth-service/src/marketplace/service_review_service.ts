import type { Firestore } from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import {
  SERVICE_LISTINGS,
  type ServiceListing,
} from './service_listing_service.js';
import {
  SERVICE_INQUIRIES,
  type ServiceInquiryThread,
} from './service_inquiry_service.js';

/**
 * Services reviews — Daraz-style split: the PROVIDER profile carries an
 * overall seller rating and each LISTING carries its own product rating.
 * The two aggregates never share votes: a listing review updates only that
 * listing's average, a provider review only the provider's.
 *
 * Eligibility is evidence-based, never client-asserted: the customer must
 * be the guest of a thread whose completion handshake completed (BOTH
 * parties confirmed in-chat). One review per target per thread — the
 * deterministic review id makes duplicates a transaction conflict, and
 * self-review is structurally impossible because a provider cannot be the
 * guest of their own listing's thread.
 */

export const SERVICE_REVIEWS = 'serviceReviews';
const MAX_TEXT_LEN = 1000;

export interface ServiceReview {
  reviewId: string;
  threadId: string;
  targetType: 'listing' | 'provider';
  targetId: string;
  listingId: string;
  vendorId: string;
  customerUid: string;
  customerName: string;
  rating: number;
  text: string | null;
  createdAt: string;
}

function err(code: string, status: number, message: string): never {
  throw new RideDomainError(code, status, message);
}

function nowIso(): string {
  return new Date().toISOString();
}

export function publicReview(r: ServiceReview) {
  return {
    reviewId: r.reviewId,
    targetType: r.targetType,
    targetId: r.targetId,
    listingId: r.listingId,
    vendorId: r.vendorId,
    customerName: r.customerName,
    rating: r.rating,
    text: r.text,
    createdAt: r.createdAt,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Submit a review for a completed interaction. Server-side validation:
 * thread exists and caller is its guest → completion handshake done →
 * target matches the thread → no prior review for this target+thread.
 * Aggregate update is atomic with the review write.
 */
export async function createServiceReview(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
): Promise<ServiceReview> {
  const threadId = body.threadId;
  if (typeof threadId !== 'string' || threadId.trim() === '') {
    err('VALIDATION_ERROR', 400, 'threadId is required.');
  }
  const targetType = body.targetType;
  if (targetType !== 'listing' && targetType !== 'provider') {
    err('VALIDATION_ERROR', 400, "targetType must be 'listing' or 'provider'.");
  }
  const rating = body.rating;
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    err('VALIDATION_ERROR', 400, 'rating must be an integer between 1 and 5.');
  }
  let text: string | null = null;
  if (body.text != null) {
    if (typeof body.text !== 'string') {
      err('VALIDATION_ERROR', 400, 'text must be a string.');
    }
    const t = (body.text as string).trim();
    if (t.length > MAX_TEXT_LEN) {
      err('VALIDATION_ERROR', 400, `text must be at most ${MAX_TEXT_LEN} characters.`);
    }
    text = t === '' ? null : t;
  }

  return db.runTransaction(async (tx) => {
    const threadSnap = await tx.get(
      db.collection(SERVICE_INQUIRIES).doc(threadId.trim()),
    );
    if (!threadSnap.exists) err('INQUIRY_NOT_FOUND', 404, 'Interaction not found.');
    const thread = threadSnap.data() as ServiceInquiryThread;
    if (thread.guestUid !== uid) {
      // The vendor (or a stranger) can never review their own interaction —
      // only the customer side of a completed thread.
      err('FORBIDDEN', 403, 'Only the customer of this interaction can review it.');
    }
    if (thread.completionConfirmedAt == null) {
      err(
        'COMPLETION_NOT_VERIFIED',
        409,
        'A review is only possible after both parties confirm completion in the chat.',
      );
    }

    const targetId =
      targetType === 'listing' ? thread.listingId : thread.vendorId;
    // Deterministic id — a second review of the same target from the same
    // interaction collides inside the transaction and never double-counts.
    const reviewId = `svc-rev-${targetType}-${thread.threadId}`;
    const reviewRef = db.collection(SERVICE_REVIEWS).doc(reviewId);
    const existing = await tx.get(reviewRef);
    if (existing.exists) {
      err('REVIEW_ALREADY_EXISTS', 409, 'You have already reviewed this interaction.');
    }

    const customerSnap = await tx.get(db.collection('users').doc(uid));
    const customerName =
      typeof customerSnap.data()?.displayName === 'string' &&
      (customerSnap.data()!.displayName as string).trim()
        ? (customerSnap.data()!.displayName as string).trim()
        : 'ORA Customer';

    const review: ServiceReview = {
      reviewId,
      threadId: thread.threadId,
      targetType,
      targetId,
      listingId: thread.listingId,
      vendorId: thread.vendorId,
      customerUid: uid,
      customerName,
      rating,
      text,
      createdAt: nowIso(),
    };

    if (targetType === 'listing') {
      const lRef = db.collection(SERVICE_LISTINGS).doc(thread.listingId);
      const lSnap = await tx.get(lRef);
      // The listing may have been removed since completion — the review is
      // still evidence and still counts toward the aggregate record.
      if (lSnap.exists) {
        const l = lSnap.data() as ServiceListing;
        const count = (l.ratingCount ?? 0) + 1;
        const avg = round1(((l.ratingAvg ?? 0) * (l.ratingCount ?? 0) + rating) / count);
        tx.update(lRef, { ratingAvg: avg, ratingCount: count });
      }
    } else {
      const vRef = db.collection('vendors').doc(thread.vendorId);
      const vSnap = await tx.get(vRef);
      if (vSnap.exists) {
        const v = vSnap.data() as { ratingAvg?: number; ratingCount?: number };
        const count = (v.ratingCount ?? 0) + 1;
        const avg = round1(((v.ratingAvg ?? 0) * (v.ratingCount ?? 0) + rating) / count);
        tx.update(vRef, { ratingAvg: avg, ratingCount: count });
      }
    }

    tx.set(reviewRef, review);
    return review;
  });
}

export async function listListingReviews(
  db: Firestore,
  listingId: string,
  limit = 50,
): Promise<ServiceReview[]> {
  const snap = await db
    .collection(SERVICE_REVIEWS)
    .where('targetType', '==', 'listing')
    .where('targetId', '==', listingId)
    .limit(Math.min(Math.max(limit, 1), 100))
    .get();
  return snap.docs
    .map((d) => d.data() as ServiceReview)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listProviderReviews(
  db: Firestore,
  vendorId: string,
  limit = 50,
): Promise<ServiceReview[]> {
  const snap = await db
    .collection(SERVICE_REVIEWS)
    .where('targetType', '==', 'provider')
    .where('targetId', '==', vendorId)
    .limit(Math.min(Math.max(limit, 1), 100))
    .get();
  return snap.docs
    .map((d) => d.data() as ServiceReview)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Threads the customer may still review — drives the review prompt UI. */
export async function listReviewableInteractions(
  db: Firestore,
  uid: string,
): Promise<
  Array<{
    threadId: string;
    listingId: string;
    listingTitle: string;
    vendorId: string;
    completionConfirmedAt: string;
    listingReviewed: boolean;
    providerReviewed: boolean;
  }>
> {
  const threadsSnap = await db
    .collection(SERVICE_INQUIRIES)
    .where('guestUid', '==', uid)
    .limit(50)
    .get();
  const completed = threadsSnap.docs
    .map((d) => d.data() as ServiceInquiryThread)
    .filter((t) => t.completionConfirmedAt != null);
  const out = [];
  for (const t of completed) {
    const [listingRev, providerRev] = await Promise.all([
      db.collection(SERVICE_REVIEWS).doc(`svc-rev-listing-${t.threadId}`).get(),
      db.collection(SERVICE_REVIEWS).doc(`svc-rev-provider-${t.threadId}`).get(),
    ]);
    out.push({
      threadId: t.threadId,
      listingId: t.listingId,
      listingTitle: t.listingTitle,
      vendorId: t.vendorId,
      completionConfirmedAt: t.completionConfirmedAt!,
      listingReviewed: listingRev.exists,
      providerReviewed: providerRev.exists,
    });
  }
  return out;
}
