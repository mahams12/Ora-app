import { Router } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthedRequest } from '../middleware/auth';
import { sendApiError, logSafe } from '../http/errors';
import { getRequestId } from '../http/request_id';
import { RideDomainError } from '../rides/types';
import { WalletError } from '../wallet/types';
import {
  claimIdempotencyKey,
  completeIdempotency,
  hashRequest,
  releaseIdempotencyOnDefinitiveFailure,
  requireIdempotencyKey,
} from '../http/idempotency';
import {
  servicesCatalogue,
  rentalCatalogueVersion,
} from './catalogue/catalogue';
import {
  browseServiceListings,
  createServiceListing,
  deleteServiceListing,
  getServiceListing,
  getServiceProviderProfile,
  listMineService,
  pauseServiceListing,
  publicServiceListing,
  publicServiceSummary,
  setServiceAvailability,
  submitServiceListing,
  unpauseServiceListing,
  updateServiceListing,
  type ServiceBrowseFilters,
  type ServiceListingStatus,
} from './service_listing_service';
import {
  createCategoryRequest,
  listMyCategoryRequests,
  publicCategoryRequest,
} from './service_category_service';
import {
  createServiceInquiry,
  getServiceInquiry,
  listServiceInquiries,
  publicServiceMessage,
  publicServiceThread,
  replyToServiceInquiry,
  confirmServiceCompletion,
} from './service_inquiry_service';
import {
  projectChatAccessToRtdb,
  projectInquiryMessageToRtdb,
} from './chat_rtdb';
import {
  createServiceReview,
  listListingReviews,
  listProviderReviews,
  listReviewableInteractions,
  publicReview,
} from './service_review_service';

const LISTING_STATUSES = new Set<ServiceListingStatus>([
  'draft',
  'pending_review',
  'active',
  'paused',
  'rejected',
  'suspended',
]);

function sendData(
  req: AuthedRequest,
  res: import('express').Response,
  httpStatus: number,
  data: unknown,
): void {
  res.status(httpStatus).json({
    data,
    requestId: getRequestId(req),
    timestamp: new Date().toISOString(),
  });
}

function handleError(
  req: AuthedRequest,
  res: import('express').Response,
  op: string,
  err: unknown,
  fallback: string,
): void {
  if (err instanceof RideDomainError || err instanceof WalletError) {
    sendApiError(req, res, err.httpStatus, err.code, err.message, err.details);
    return;
  }
  logSafe(`${op}_failed`, {
    requestId: getRequestId(req),
    uid: req.caller?.uid,
    op,
    errorType: err instanceof Error ? err.name : 'unknown',
  });
  sendApiError(req, res, 500, 'INTERNAL', fallback);
}

function callerUid(req: AuthedRequest): string {
  if (!req.caller) {
    throw new RideDomainError('UNAUTHENTICATED', 401, 'Not authenticated.');
  }
  return req.caller.uid;
}

function bodyObj(req: AuthedRequest): Record<string, unknown> {
  const body = req.body;
  if (body == null || typeof body !== 'object' || Array.isArray(body)) {
    throw new RideDomainError(
      'VALIDATION_ERROR',
      400,
      'Request body must be a JSON object.',
    );
  }
  return body as Record<string, unknown>;
}

/**
 * /v1/marketplace/services — the independent services module. Collections,
 * permissions, fees and moderation share nothing with rental: parallel
 * structure, separate state.
 */
export function createServicesMarketplaceRouter(db: Firestore): Router {
  const router = Router();

  // Services catalogue — categories/subcategories ids the app ships.
  router.get('/services/catalogue', (req: AuthedRequest, res) => {
    sendData(req, res, 200, {
      version: rentalCatalogueVersion(),
      categories: servicesCatalogue(),
    });
  });

  // Public browse — active listings only; contact details never leak here.
  router.get('/services/listings', async (req: AuthedRequest, res) => {
    try {
      callerUid(req);
      const sort = req.query.sort;
      if (
        sort != null &&
        !['newest', 'price_asc', 'price_desc', 'rating_desc'].includes(
          String(sort),
        )
      ) {
        throw new RideDomainError(
          'VALIDATION_ERROR',
          400,
          'sort must be newest|price_asc|price_desc|rating_desc.',
        );
      }
      const filters: ServiceBrowseFilters = {
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        categoryId:
          typeof req.query.categoryId === 'string'
            ? req.query.categoryId
            : undefined,
        subcategoryId:
          typeof req.query.subcategoryId === 'string'
            ? req.query.subcategoryId
            : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        sort: sort as ServiceBrowseFilters['sort'],
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      };
      const result = await browseServiceListings(db, filters);
      // Resolve provider display names for the page — vendor cards show the
      // business name, not a generic "Service provider" label.
      const vendorIds = [...new Set(result.items.map((l) => l.vendorId))];
      const vendorSnaps = await Promise.all(
        vendorIds.map((id) => db.collection('vendors').doc(id).get()),
      );
      const vendorNames = new Map<string, string | null>();
      for (const snap of vendorSnaps) {
        vendorNames.set(
          snap.id,
          snap.exists
            ? ((snap.data() as { displayName?: string | null }).displayName ??
                null)
            : null,
        );
      }
      sendData(req, res, 200, {
        items: result.items.map((l) =>
          publicServiceSummary(l, vendorNames.get(l.vendorId) ?? undefined),
        ),
        nextCursor: result.nextCursor,
      });
    } catch (err) {
      handleError(req, res, 'services_browse', err, 'Could not load listings.');
    }
  });

  // Vendor: own listings (any status).
  router.get('/services/mine', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const status =
        typeof req.query.status === 'string' &&
        LISTING_STATUSES.has(req.query.status as ServiceListingStatus)
          ? (req.query.status as ServiceListingStatus)
          : undefined;
      const items = await listMineService(db, uid, status);
      sendData(req, res, 200, {
        items: items.map((l) => publicServiceListing(l)),
      });
    } catch (err) {
      handleError(req, res, 'services_mine', err, 'Could not load listings.');
    }
  });

  // Vendor: create draft. Idempotency-Key required.
  router.post('/services/listings', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const replay = await claimIdempotencyKey(db, key, hashRequest(body), uid);
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const listing = await createServiceListing(db, uid, body);
        const bodyOut = {
          data: publicServiceListing(listing),
          requestId: getRequestId(req),
          timestamp: new Date().toISOString(),
        };
        await completeIdempotency(db, key, { httpStatus: 201, body: bodyOut });
        res.status(201).json(bodyOut);
      } catch (err) {
        await releaseIdempotencyOnDefinitiveFailure(db, key, err);
        throw err;
      }
    } catch (err) {
      handleError(req, res, 'services_create', err, 'Could not create listing.');
    }
  });

  // Public detail — active listings (owner may view own in any status).
  router.get('/services/listings/:listingId', async (req: AuthedRequest, res) => {
    try {
      const uid = req.caller?.uid ?? null;
      const { listing, vendorName, ownerPhone } = await getServiceListing(
        db,
        uid,
        req.params.listingId,
      );
      const payload = publicServiceListing(listing, vendorName ?? undefined);
      if (uid !== listing.ownerUid) {
        // Customers see only the approved public version.
        payload.pendingEdit = null;
      }
      sendData(req, res, 200, { ...payload, ownerPhone });
    } catch (err) {
      handleError(req, res, 'services_detail', err, 'Could not load listing.');
    }
  });

  // Vendor: edit. Idempotency-Key required — a successful edit charges the
  // configured services listing fee.
  router.patch('/services/listings/:listingId', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const replay = await claimIdempotencyKey(db, key, hashRequest(body), uid);
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const expectedVersion =
          typeof body.expectedVersion === 'number' ? body.expectedVersion : undefined;
        const listing = await updateServiceListing(
          db,
          uid,
          req.params.listingId,
          body,
          expectedVersion,
        );
        const bodyOut = {
          data: publicServiceListing(listing),
          requestId: getRequestId(req),
          timestamp: new Date().toISOString(),
        };
        await completeIdempotency(db, key, { httpStatus: 200, body: bodyOut });
        res.status(200).json(bodyOut);
      } catch (err) {
        await releaseIdempotencyOnDefinitiveFailure(db, key, err);
        throw err;
      }
    } catch (err) {
      handleError(req, res, 'services_edit', err, 'Could not update listing.');
    }
  });

  router.post('/services/listings/:listingId/submit', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const listing = await submitServiceListing(db, uid, req.params.listingId);
      sendData(req, res, 200, publicServiceListing(listing));
    } catch (err) {
      handleError(req, res, 'services_submit', err, 'Could not publish listing.');
    }
  });

  router.post('/services/listings/:listingId/pause', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const listing = await pauseServiceListing(db, uid, req.params.listingId);
      sendData(req, res, 200, publicServiceListing(listing));
    } catch (err) {
      handleError(req, res, 'services_pause', err, 'Could not pause listing.');
    }
  });

  router.post('/services/listings/:listingId/unpause', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const listing = await unpauseServiceListing(db, uid, req.params.listingId);
      sendData(req, res, 200, publicServiceListing(listing));
    } catch (err) {
      handleError(req, res, 'services_unpause', err, 'Could not unpause listing.');
    }
  });

  router.post('/services/listings/:listingId/availability', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      if (typeof body.available !== 'boolean') {
        throw new RideDomainError('VALIDATION_ERROR', 400, 'available must be a boolean.');
      }
      const listing = await setServiceAvailability(db, uid, req.params.listingId, body.available);
      sendData(req, res, 200, publicServiceListing(listing));
    } catch (err) {
      handleError(req, res, 'services_availability', err, 'Could not update availability.');
    }
  });

  router.delete('/services/listings/:listingId', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const listing = await deleteServiceListing(db, uid, req.params.listingId);
      sendData(req, res, 200, publicServiceListing(listing));
    } catch (err) {
      handleError(req, res, 'services_delete', err, 'Could not delete listing.');
    }
  });

  // ── Provider profile ───────────────────────────────────────────────────

  router.get('/services/providers/:vendorId', async (req: AuthedRequest, res) => {
    try {
      callerUid(req);
      const { profile, listings } = await getServiceProviderProfile(
        db,
        req.params.vendorId,
      );
      sendData(req, res, 200, {
        profile,
        listings: listings.map((l) => publicServiceSummary(l)),
      });
    } catch (err) {
      handleError(req, res, 'services_provider', err, 'Could not load provider.');
    }
  });

  // ── Category access requests (vendor side) ─────────────────────────────

  router.post('/services/category-requests', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const request = await createCategoryRequest(db, uid, body);
      sendData(req, res, 201, publicCategoryRequest(request));
    } catch (err) {
      handleError(req, res, 'services_catreq_create', err, 'Could not file category request.');
    }
  });

  router.get('/services/category-requests', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const items = await listMyCategoryRequests(db, uid);
      sendData(req, res, 200, { items: items.map(publicCategoryRequest) });
    } catch (err) {
      handleError(req, res, 'services_catreq_list', err, 'Could not load category requests.');
    }
  });

  // ── Inquiries (chat) ───────────────────────────────────────────────────

  router.post('/services/inquiries', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const replay = await claimIdempotencyKey(db, key, hashRequest(body), uid);
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const result = await createServiceInquiry(db, uid, body, getRequestId(req));
        await projectInquiryMessageToRtdb(result.thread, result.message, 'service');
        const bodyOut = {
          data: {
            thread: publicServiceThread(result.thread),
            message: publicServiceMessage(result.message),
            created: result.created,
          },
          requestId: getRequestId(req),
          timestamp: new Date().toISOString(),
        };
        await completeIdempotency(db, key, { httpStatus: 201, body: bodyOut });
        res.status(201).json(bodyOut);
      } catch (err) {
        await releaseIdempotencyOnDefinitiveFailure(db, key, err);
        throw err;
      }
    } catch (err) {
      handleError(req, res, 'services_inquiry_create', err, 'Could not send inquiry.');
    }
  });

  router.get('/services/inquiries', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const role = req.query.role === 'vendor' ? 'vendor' : 'customer';
      const items = await listServiceInquiries(db, uid, role, {
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
      });
      sendData(req, res, 200, { items: items.map(publicServiceThread) });
    } catch (err) {
      handleError(req, res, 'services_inquiry_list', err, 'Could not load inquiries.');
    }
  });

  router.get('/services/inquiries/:threadId', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const result = await getServiceInquiry(db, uid, req.params.threadId, {
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
      });
      await projectChatAccessToRtdb(result.thread);
      sendData(req, res, 200, {
        thread: publicServiceThread(result.thread),
        messages: result.messages.map(publicServiceMessage),
      });
    } catch (err) {
      handleError(req, res, 'services_inquiry_get', err, 'Could not load inquiry.');
    }
  });

  router.post('/services/inquiries/:threadId/reply', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const result = await replyToServiceInquiry(
        db,
        uid,
        req.params.threadId,
        body.body,
        getRequestId(req),
      );
      await projectInquiryMessageToRtdb(result.thread, result.message, 'service');
      sendData(req, res, 201, {
        thread: publicServiceThread(result.thread),
        message: publicServiceMessage(result.message),
      });
    } catch (err) {
      handleError(req, res, 'services_inquiry_reply', err, 'Could not send reply.');
    }
  });

  // Completion handshake — the verified-interaction record behind reviews.
  router.post('/services/inquiries/:threadId/confirm-completion', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const thread = await confirmServiceCompletion(
        db,
        uid,
        req.params.threadId,
        getRequestId(req),
      );
      sendData(req, res, 200, publicServiceThread(thread));
    } catch (err) {
      handleError(req, res, 'services_confirm_completion', err, 'Could not confirm completion.');
    }
  });

  // ── Reviews ────────────────────────────────────────────────────────────

  router.post('/services/reviews', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const review = await createServiceReview(db, uid, body);
      sendData(req, res, 201, publicReview(review));
    } catch (err) {
      handleError(req, res, 'services_review_create', err, 'Could not submit review.');
    }
  });

  router.get('/services/listings/:listingId/reviews', async (req: AuthedRequest, res) => {
    try {
      callerUid(req);
      const items = await listListingReviews(db, req.params.listingId);
      sendData(req, res, 200, { items: items.map(publicReview) });
    } catch (err) {
      handleError(req, res, 'services_listing_reviews', err, 'Could not load reviews.');
    }
  });

  router.get('/services/providers/:vendorId/reviews', async (req: AuthedRequest, res) => {
    try {
      callerUid(req);
      const items = await listProviderReviews(db, req.params.vendorId);
      sendData(req, res, 200, { items: items.map(publicReview) });
    } catch (err) {
      handleError(req, res, 'services_provider_reviews', err, 'Could not load reviews.');
    }
  });

  router.get('/services/reviewable', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const items = await listReviewableInteractions(db, uid);
      sendData(req, res, 200, { items });
    } catch (err) {
      handleError(req, res, 'services_reviewable', err, 'Could not load reviewable interactions.');
    }
  });

  return router;
}
