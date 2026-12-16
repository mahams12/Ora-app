import { Router, type Response } from 'express';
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
  rentalCatalogue,
  rentalCatalogueVersion,
} from './catalogue/catalogue';
import {
  browseListings,
  createListing,
  getListing,
  listMine,
  pauseListing,
  publicListing,
  publicListingSummary,
  submitListing,
  deleteListing,
  setAvailability,
  unpauseListing,
  updateListing,
  type BrowseFilters,
  type ListingStatus,
} from './rental_listing_service';
import {
  ACTIVE_BOOKING_STATUSES,
  createBooking,
  customerTransition,
  getBooking,
  listBookings,
  listingAvailability,
  publicBooking,
  vendorTransition,
  type RentalBookingStatus,
  type VendorBookingAction,
} from './rental_booking_service';
import {
  createInquiry,
  getInquiry,
  listInquiries,
  publicMessage,
  publicThread,
  replyToInquiry,
} from './rental_inquiry_service';
import {
  projectChatAccessToRtdb,
  projectInquiryMessageToRtdb,
} from './chat_rtdb';

const LISTING_STATUSES = new Set<ListingStatus>([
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
  if (err instanceof RideDomainError) {
    sendApiError(req, res, err.httpStatus, err.code, err.message, err.details);
    return;
  }
  if (err instanceof WalletError) {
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
 * /v1/marketplace — rental marketplace (D-02 vendors model). Public browse
 * returns only `active` listings; vendor CRUD requires an approved
 * vendors/{uid}_rental profile. Listing moderation lives under /v1/admin.
 */
export function createRentalMarketplaceRouter(db: Firestore): Router {
  const router = Router();

  // Public catalogue contract — same IDs the bundled app catalogue ships.
  router.get('/catalogue', (req: AuthedRequest, res) => {
    sendData(req, res, 200, {
      version: rentalCatalogueVersion(),
      categories: rentalCatalogue(),
    });
  });

  // Public browse — active listings only.
  router.get('/rental/listings', async (req: AuthedRequest, res) => {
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
      const filters: BrowseFilters = {
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        categoryId:
          typeof req.query.categoryId === 'string'
            ? req.query.categoryId
            : undefined,
        propertyType:
          typeof req.query.propertyType === 'string'
            ? req.query.propertyType
            : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        sort: sort as BrowseFilters['sort'],
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      };
      const result = await browseListings(db, filters);
      sendData(req, res, 200, {
        items: result.items.map((l) => publicListingSummary(l)),
        nextCursor: result.nextCursor,
      });
    } catch (err) {
      handleError(req, res, 'rental_browse', err, 'Could not load listings.');
    }
  });

  // Vendor: own listings (any status).
  router.get('/rental/mine', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const status =
        typeof req.query.status === 'string' &&
        LISTING_STATUSES.has(req.query.status as ListingStatus)
          ? (req.query.status as ListingStatus)
          : undefined;
      const items = await listMine(db, uid, status);
      // Owner payload keeps full images — the edit form pre-populates photos
      // from it. Customer browse uses the stripped summary instead.
      sendData(req, res, 200, { items: items.map((l) => publicListing(l)) });
    } catch (err) {
      handleError(req, res, 'rental_mine', err, 'Could not load listings.');
    }
  });

  // Vendor: create draft. Idempotency-Key required.
  router.post('/rental/listings', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const replay = await claimIdempotencyKey(
        db,
        key,
        hashRequest(body),
        uid,
      );
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const listing = await createListing(db, uid, body);
        const bodyOut = {
          data: publicListing(listing),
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
      handleError(req, res, 'rental_create', err, 'Could not create listing.');
    }
  });

  // Public detail — active listings (owner may view own in any status).
  router.get('/rental/listings/:listingId', async (req: AuthedRequest, res) => {
    try {
      const uid = req.caller?.uid ?? null;
      const { listing, vendorName, ownerPhone } = await getListing(
        db,
        uid,
        req.params.listingId,
      );
      const payload = publicListing(listing, vendorName ?? undefined);
      if (uid !== listing.ownerUid) {
        // Customers see only the approved public version — a pending edit's
        // unpublished content is owner/admin-only.
        payload.pendingEdit = null;
      }
      sendData(req, res, 200, {
        ...payload,
        ownerPhone,
      });
    } catch (err) {
      handleError(req, res, 'rental_detail', err, 'Could not load listing.');
    }
  });

  // Vendor: edit. Idempotency-Key required — a successful edit charges the
  // configured listing fee, so network retries/double taps must replay the
  // stored response rather than deduct twice.
  router.patch(
    '/rental/listings/:listingId',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const body = bodyObj(req);
        const key = requireIdempotencyKey(req.header('Idempotency-Key'));
        const replay = await claimIdempotencyKey(
          db,
          key,
          hashRequest({ ...body, listingId: req.params.listingId }),
          uid,
        );
        if (replay) {
          res.status(replay.httpStatus).json(replay.body);
          return;
        }
        const expectedVersion =
          typeof body.expectedVersion === 'number'
            ? body.expectedVersion
            : undefined;
        try {
          const listing = await updateListing(
            db,
            uid,
            req.params.listingId,
            body,
            expectedVersion,
          );
          const bodyOut = {
            data: publicListing(listing),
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
        handleError(req, res, 'rental_update', err, 'Could not update listing.');
      }
    },
  );

  // Vendor: draft|rejected → pending_review.
  router.post(
    '/rental/listings/:listingId/submit',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const listing = await submitListing(db, uid, req.params.listingId);
        sendData(req, res, 200, publicListing(listing));
      } catch (err) {
        handleError(req, res, 'rental_submit', err, 'Could not submit listing.');
      }
    },
  );

  router.post(
    '/rental/listings/:listingId/pause',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const listing = await pauseListing(db, uid, req.params.listingId);
        sendData(req, res, 200, publicListing(listing));
      } catch (err) {
        handleError(req, res, 'rental_pause', err, 'Could not pause listing.');
      }
    },
  );

  router.post(
    '/rental/listings/:listingId/unpause',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const listing = await unpauseListing(db, uid, req.params.listingId);
        sendData(req, res, 200, publicListing(listing));
      } catch (err) {
        handleError(req, res, 'rental_unpause', err, 'Could not unpause listing.');
      }
    },
  );

  // Vendor: availability toggle — visible-but-unavailable (not hidden like
  // pause). Availability is not content, so it never triggers re-moderation.
  router.post(
    '/rental/listings/:listingId/availability',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const body = bodyObj(req);
        if (typeof body.available !== 'boolean') {
          throw new RideDomainError(
            'VALIDATION_ERROR',
            400,
            'available must be a boolean.',
          );
        }
        const listing = await setAvailability(
          db,
          uid,
          req.params.listingId,
          body.available,
        );
        sendData(req, res, 200, publicListing(listing));
      } catch (err) {
        handleError(req, res, 'rental_availability', err, 'Could not update availability.');
      }
    },
  );

  // Vendor: soft delete — any non-suspended listing. The record is kept for
  // audit/history but vanishes from browse, mine and detail surfaces.
  const deleteHandler = async (req: AuthedRequest, res: import('express').Response) => {
    try {
      const uid = callerUid(req);
      const listing = await deleteListing(db, uid, req.params.listingId);
      sendData(req, res, 200, publicListing(listing));
    } catch (err) {
      handleError(req, res, 'rental_delete', err, 'Could not delete listing.');
    }
  };
  // REST DELETE matches the other marketplace categories; POST …/delete kept
  // as an explicit-action alias.
  router.delete('/rental/listings/:listingId', deleteHandler);
  router.post('/rental/listings/:listingId/delete', deleteHandler);

  // ── STEP 6: bookings ────────────────────────────────────────────────────
  //
  // Contact-only marketplace pivot (Dec 2026): the booking lifecycle is
  // disabled — customers contact vendors directly instead of booking in-app.
  // The implementation below is preserved intact for reversibility; set
  // RENTAL_BOOKINGS_ENABLED=true to re-enable. While disabled, booking and
  // night-lock/availability endpoints return 404 exactly like unknown routes.
  const bookingsEnabled = process.env.RENTAL_BOOKINGS_ENABLED === 'true';
  if (!bookingsEnabled) {
    const disabled = (req: AuthedRequest, res: Response) => {
      sendApiError(req, res, 404, 'NOT_FOUND', 'Route not found.');
    };
    router.all('/rental/bookings', disabled);
    router.all('/rental/bookings/*', disabled);
    router.all('/rental/listings/:listingId/availability', disabled);
  }

  const BOOKING_STATUSES = new Set<RentalBookingStatus>([
    ...ACTIVE_BOOKING_STATUSES,
    'declined',
    'cancelled',
    'completed',
  ]);

  // Customer: request a booking. Idempotency-Key required.
  router.post('/rental/bookings', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const correlationId = getRequestId(req);
      const replay = await claimIdempotencyKey(
        db,
        key,
        hashRequest({ op: 'rental_booking_create', ...body }),
        uid,
      );
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const booking = await createBooking(db, uid, body, correlationId, new Date());
        const bodyOut = {
          data: publicBooking(booking),
          requestId: correlationId,
          timestamp: new Date().toISOString(),
        };
        await completeIdempotency(db, key, { httpStatus: 201, body: bodyOut });
        res.status(201).json(bodyOut);
      } catch (err) {
        await releaseIdempotencyOnDefinitiveFailure(db, key, err);
        throw err;
      }
    } catch (err) {
      handleError(req, res, 'booking_create', err, 'Could not create booking.');
    }
  });

  // role=customer → own requests; role=vendor → booking inbox.
  router.get('/rental/bookings', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const role = req.query.role === 'vendor' ? 'vendor' : 'customer';
      const status =
        typeof req.query.status === 'string' &&
        BOOKING_STATUSES.has(req.query.status as RentalBookingStatus)
          ? req.query.status
          : undefined;
      const result = await listBookings(db, uid, role, {
        status,
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      });
      sendData(req, res, 200, {
        items: result.items.map((b) => publicBooking(b)),
        nextCursor: result.nextCursor,
      });
    } catch (err) {
      handleError(req, res, 'booking_list', err, 'Could not load bookings.');
    }
  });

  router.get('/rental/bookings/:bookingId', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const booking = await getBooking(db, uid, req.params.bookingId);
      sendData(req, res, 200, publicBooking(booking));
    } catch (err) {
      handleError(req, res, 'booking_get', err, 'Could not load booking.');
    }
  });

  // Vendor actions: accept | decline | confirm | cancel | complete.
  router.post(
    '/rental/bookings/:bookingId/vendor-action',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const body = bodyObj(req);
        const allowed = new Set(['action', 'note', 'expectedVersion']);
        const extra = Object.keys(body).filter((k) => !allowed.has(k));
        if (extra.length > 0) {
          throw new RideDomainError(
            'VALIDATION_ERROR',
            400,
            `Unknown fields: ${extra.join(', ')}.`,
          );
        }
        const action = body.action as VendorBookingAction;
        const expectedVersion =
          typeof body.expectedVersion === 'number'
            ? body.expectedVersion
            : null;
        const booking = await vendorTransition(
          db,
          uid,
          req.params.bookingId,
          action,
          body.note,
          expectedVersion,
          getRequestId(req),
          new Date(),
        );
        sendData(req, res, 200, publicBooking(booking));
      } catch (err) {
        handleError(req, res, 'booking_vendor', err, 'Could not update booking.');
      }
    },
  );

  // Customer actions: cancel.
  router.post(
    '/rental/bookings/:bookingId/customer-action',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const body = bodyObj(req);
        const allowed = new Set(['action', 'note', 'expectedVersion']);
        const extra = Object.keys(body).filter((k) => !allowed.has(k));
        if (extra.length > 0) {
          throw new RideDomainError(
            'VALIDATION_ERROR',
            400,
            `Unknown fields: ${extra.join(', ')}.`,
          );
        }
        if (body.action !== 'cancel') {
          throw new RideDomainError(
            'VALIDATION_ERROR',
            400,
            "action must be 'cancel'.",
          );
        }
        const expectedVersion =
          typeof body.expectedVersion === 'number'
            ? body.expectedVersion
            : null;
        const booking = await customerTransition(
          db,
          uid,
          req.params.bookingId,
          'cancel',
          body.note,
          expectedVersion,
          getRequestId(req),
          new Date(),
        );
        sendData(req, res, 200, publicBooking(booking));
      } catch (err) {
        handleError(
          req,
          res,
          'booking_customer',
          err,
          'Could not update booking.',
        );
      }
    },
  );

  // Booked nights for the listing's availability calendar.
  router.get(
    '/rental/listings/:listingId/availability',
    async (req: AuthedRequest, res) => {
      try {
        const uid = req.caller?.uid ?? null;
        const from =
          typeof req.query.from === 'string'
            ? req.query.from
            : new Date().toISOString().slice(0, 10);
        const to =
          typeof req.query.to === 'string'
            ? req.query.to
            : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
                .toISOString()
                .slice(0, 10);
        const result = await listingAvailability(
          db,
          uid,
          req.params.listingId,
          from,
          to,
        );
        sendData(req, res, 200, result);
      } catch (err) {
        handleError(
          req,
          res,
          'rental_availability',
          err,
          'Could not load availability.',
        );
      }
    },
  );

  // ── STEP 6: inquiries ───────────────────────────────────────────────────

  // Customer: open a thread on a listing (or append to the existing one).
  router.post('/rental/inquiries', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const body = bodyObj(req);
      const key = requireIdempotencyKey(req.header('Idempotency-Key'));
      const correlationId = getRequestId(req);
      const replay = await claimIdempotencyKey(
        db,
        key,
        hashRequest({ op: 'rental_inquiry_create', ...body }),
        uid,
      );
      if (replay) {
        res.status(replay.httpStatus).json(replay.body);
        return;
      }
      try {
        const { thread, message, created } = await createInquiry(
          db,
          uid,
          body,
          correlationId,
        );
        await projectInquiryMessageToRtdb(thread, message, 'rental');
        const bodyOut = {
          data: { thread: publicThread(thread), message: publicMessage(message) },
          requestId: correlationId,
          timestamp: new Date().toISOString(),
        };
        await completeIdempotency(db, key, {
          httpStatus: created ? 201 : 200,
          body: bodyOut,
        });
        res.status(created ? 201 : 200).json(bodyOut);
      } catch (err) {
        await releaseIdempotencyOnDefinitiveFailure(db, key, err);
        throw err;
      }
    } catch (err) {
      handleError(req, res, 'inquiry_create', err, 'Could not send inquiry.');
    }
  });

  // Thread list — role=customer | vendor.
  router.get('/rental/inquiries', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const role = req.query.role === 'vendor' ? 'vendor' : 'customer';
      const items = await listInquiries(db, uid, role, {
        limit:
          typeof req.query.limit === 'string'
            ? Number.parseInt(req.query.limit, 10)
            : undefined,
      });
      sendData(req, res, 200, { items: items.map((t) => publicThread(t)) });
    } catch (err) {
      handleError(req, res, 'inquiry_list', err, 'Could not load inquiries.');
    }
  });

  // Thread detail + messages (participants only).
  router.get('/rental/inquiries/:threadId', async (req: AuthedRequest, res) => {
    try {
      const uid = callerUid(req);
      const { thread, messages } = await getInquiry(
        db,
        uid,
        req.params.threadId,
        {
          limit:
            typeof req.query.limit === 'string'
              ? Number.parseInt(req.query.limit, 10)
              : undefined,
        },
      );
      await projectChatAccessToRtdb(thread);
      sendData(req, res, 200, {
        thread: publicThread(thread),
        messages: messages.map((m) => publicMessage(m)),
      });
    } catch (err) {
      handleError(req, res, 'inquiry_get', err, 'Could not load inquiry.');
    }
  });

  // Reply — either participant; vendor replies need approved vendor status.
  router.post(
    '/rental/inquiries/:threadId/messages',
    async (req: AuthedRequest, res) => {
      try {
        const uid = callerUid(req);
        const body = bodyObj(req);
        const { thread, message } = await replyToInquiry(
          db,
          uid,
          req.params.threadId,
          body.body,
          getRequestId(req),
        );
        await projectInquiryMessageToRtdb(thread, message, 'rental');
        sendData(req, res, 201, {
          thread: publicThread(thread),
          message: publicMessage(message),
        });
      } catch (err) {
        handleError(req, res, 'inquiry_reply', err, 'Could not send reply.');
      }
    },
  );

  return router;
}
