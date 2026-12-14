import { Router } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthedRequest } from '../middleware/auth';
import { getRequestId } from '../http/request_id';
import { sendApiError, logSafe } from '../http/errors';
import { DriverAvailabilityService } from './driver_availability_service';
import { DriverOnboardingService } from './driver_onboarding_service';
import { sendDriverData, sendDriverDomainError } from './http';
import { DriverDomainError } from './types';
import { DeviceTokenService } from '../delivery/device_token_service';

export function createDriversRouter(
  db: Firestore,
  geoProjection?: import('../geo/geo_projection').GeoProjectionService | null,
  onAvailabilityTransition?: (
    driverId: string,
    state: import('./types').AvailabilityState,
  ) => void,
  availabilityService?: DriverAvailabilityService,
  driverAutoApprove = true,
): Router {
  const router = Router();
  const availability =
    availabilityService ??
    new DriverAvailabilityService(
      db,
      geoProjection ?? null,
      onAvailabilityTransition,
    );
  const onboarding = new DriverOnboardingService(db, driverAutoApprove);
  const deviceTokens = new DeviceTokenService(db);

  /**
   * POST /v1/drivers/onboarding — driver self-registration application.
   * Auto-approves until admin review exists (DRIVER_AUTO_APPROVE).
   */
  router.post('/onboarding', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const result = await onboarding.submit({
        caller: req.caller,
        body: req.body,
      });
      logSafe('DRIVER_ONBOARDING_SUBMIT', {
        operation: 'DRIVER_ONBOARDING_SUBMIT',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        driverStatus: result.body.data.driverStatus,
        approved: result.body.data.approved,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      logSafe('DRIVER_ONBOARDING_SUBMIT', {
        operation: 'DRIVER_ONBOARDING_SUBMIT',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
        errorCode: err instanceof DriverDomainError ? err.code : 'INTERNAL',
      });
      sendDriverDomainError(req, res, err);
    }
  });

  router.post('/go-online', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const result = await availability.goOnline({ caller: req.caller });
      logSafe('DRIVER_GO_ONLINE', {
        operation: 'DRIVER_GO_ONLINE',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        availabilityState: result.body.data.availabilityState,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      logSafe('DRIVER_GO_ONLINE', {
        operation: 'DRIVER_GO_ONLINE',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
        errorCode: err instanceof DriverDomainError ? err.code : 'INTERNAL',
      });
      sendDriverDomainError(req, res, err);
    }
  });

  router.get('/availability', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const result = await availability.getStatus({ caller: req.caller });
      logSafe('DRIVER_AVAILABILITY_GET', {
        operation: 'DRIVER_AVAILABILITY_GET',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        availabilityState: result.body.data.availabilityState,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      sendDriverDomainError(req, res, err);
    }
  });

  router.post('/go-offline', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const requestId = getRequestId(req);
      const result = await availability.goOffline({
        caller: req.caller,
        requestId,
      });
      logSafe('DRIVER_GO_OFFLINE', {
        operation: 'DRIVER_GO_OFFLINE',
        requestId,
        actorId: req.caller.uid,
        availabilityState: result.body.data.availabilityState,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      logSafe('DRIVER_GO_OFFLINE', {
        operation: 'DRIVER_GO_OFFLINE',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
        errorCode: err instanceof DriverDomainError ? err.code : 'INTERNAL',
      });
      sendDriverDomainError(req, res, err);
    }
  });

  /** D1 — register FCM device token (approved driver; own uid only). */
  router.post('/device-tokens', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const result = await deviceTokens.register({
        caller: req.caller,
        body: req.body,
      });
      logSafe('D1_DEVICE_TOKEN_REGISTER', {
        operation: 'D1_DEVICE_TOKEN_REGISTER',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.data);
    } catch (err) {
      logSafe('D1_DEVICE_TOKEN_REGISTER', {
        operation: 'D1_DEVICE_TOKEN_REGISTER',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
        errorCode: err instanceof DriverDomainError ? err.code : 'INTERNAL',
      });
      sendDriverDomainError(req, res, err);
    }
  });

  /** D1 — clear FCM device token (approved driver; own uid only). */
  router.delete('/device-tokens', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const started = Date.now();
    try {
      const result = await deviceTokens.clear({
        caller: req.caller,
        body: req.body,
      });
      logSafe('D1_DEVICE_TOKEN_CLEAR', {
        operation: 'D1_DEVICE_TOKEN_CLEAR',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        cleared: result.data.cleared,
        durationMs: Date.now() - started,
      });
      sendDriverData(req, res, result.httpStatus, result.data);
    } catch (err) {
      logSafe('D1_DEVICE_TOKEN_CLEAR', {
        operation: 'D1_DEVICE_TOKEN_CLEAR',
        requestId: getRequestId(req),
        actorId: req.caller.uid,
        durationMs: Date.now() - started,
        errorCode: err instanceof DriverDomainError ? err.code : 'INTERNAL',
      });
      sendDriverDomainError(req, res, err);
    }
  });

  /**
   * GET /v1/drivers/:driverId/reviews — passenger-facing review list for the
   * Logistics offer-details screen. Reads the immutable `ratings` collection
   * (passenger_rates_driver direction only) — no new schema or collections.
   * Sorted newest-first in memory so no composite index is required.
   * Stars/dates/reviewer names are real; a comment is included only when one
   * actually exists on the rating document — never fabricated.
   */
  router.get('/:driverId/reviews', async (req: AuthedRequest, res) => {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const driverId = String(req.params.driverId ?? '').trim();
    if (!driverId) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'driverId is required.');
      return;
    }
    try {
      const snap = await db
        .collection('ratings')
        .where('ratedId', '==', driverId)
        .where('ratingType', '==', 'passenger_rates_driver')
        .limit(200)
        .get();

      const rows = snap.docs
        .map((d) => d.data() as Record<string, unknown>)
        .filter((r) => typeof r['stars'] === 'number')
        .sort((a, b) =>
          String(b['createdAt'] ?? '').localeCompare(String(a['createdAt'] ?? '')),
        )
        .slice(0, 50);

      // Resolve reviewer display names — best effort, null when absent.
      const raterIds = [
        ...new Set(
          rows
            .map((r) => r['raterId'])
            .filter((v): v is string => typeof v === 'string'),
        ),
      ];
      const names = new Map<string, string | null>();
      await Promise.all(
        raterIds.map(async (uid) => {
          try {
            const u = await db.collection('users').doc(uid).get();
            const data = u.data() as Record<string, unknown> | undefined;
            const raw = data?.['displayName'] ?? data?.['name'];
            names.set(
              uid,
              typeof raw === 'string' && raw.trim().length > 0
                ? raw.trim()
                : null,
            );
          } catch {
            names.set(uid, null);
          }
        }),
      );

      const reviews = rows.map((r) => ({
        stars: r['stars'] as number,
        createdAt: typeof r['createdAt'] === 'string' ? r['createdAt'] : null,
        reviewerName:
          typeof r['raterId'] === 'string'
            ? (names.get(r['raterId'] as string) ?? null)
            : null,
        comment:
          typeof r['comment'] === 'string' && r['comment'].trim().length > 0
            ? (r['comment'] as string).trim()
            : null,
      }));

      const count = reviews.length;
      const average =
        count === 0
          ? null
          : Math.round(
              (reviews.reduce((t, r) => t + r.stars, 0) / count) * 10,
            ) / 10;

      sendDriverData(req, res, 200, {
        driverId,
        average,
        count,
        reviews,
      });
    } catch (err) {
      logSafe('driver_reviews_list_failed', {
        requestId: getRequestId(req),
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Could not load reviews.');
    }
  });

  return router;
}
