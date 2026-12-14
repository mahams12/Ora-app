import { Router } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthedRequest } from '../middleware/auth';
import { sendApiError, logSafe } from '../http/errors';
import { getRequestId } from '../http/request_id';
import { DisplayNameValidationError } from '../services/display_name';
import {
  applyVendorApplication,
  getMe,
  ModeSwitchBlockedError,
  OperatingRoleError,
  registerUser,
  setOperatingRole,
  switchMode,
  updateProfile,
  UserNotFoundError,
  VendorApplicationError,
} from '../services/users';
import type { DriverAvailabilityService } from '../drivers/driver_availability_service';
import { DriverDomainError } from '../drivers/types';

const PROFILE_ALLOWED_KEYS = new Set(['displayName', 'avatarData']);
const MODE_ALLOWED_KEYS = new Set(['mode']);
const OPERATING_ROLE_ALLOWED_KEYS = new Set(['role']);
const VENDOR_APP_ALLOWED_KEYS = new Set([
  'type',
  'details',
  'vehiclePhotoData',
  'documents',
]);

function rejectUnknownProfileFields(
  req: AuthedRequest,
  res: import('express').Response,
): boolean {
  const body = req.body;
  if (body == null || typeof body !== 'object' || Array.isArray(body)) {
    sendApiError(
      req,
      res,
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object.',
    );
    return true;
  }
  const extra = Object.keys(body).filter((key) => !PROFILE_ALLOWED_KEYS.has(key));
  if (extra.length > 0) {
    sendApiError(
      req,
      res,
      400,
      'VALIDATION_ERROR',
      'Only displayName and avatarData may be updated.',
    );
    return true;
  }
  return false;
}

export function createAuthRouter(
  db: Firestore,
  driverAvailability?: DriverAvailabilityService | null,
  vendorAutoApprove = false,
): Router {
  const router = Router();

  /**
   * POST /v1/auth/register
   *
   * Idempotent bootstrap. The Firebase uid is taken ONLY from the verified
   * bearer token. Any `uid` in the body is ignored to prevent forged identity.
   */
  router.post('/register', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }

    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.trim() === '') {
      sendApiError(
        req,
        res,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency-Key header is required for registration.',
      );
      return;
    }

    const expected = `register_${caller.uid}`;
    if (idempotencyKey !== expected) {
      sendApiError(
        req,
        res,
        403,
        'FORBIDDEN',
        'Idempotency key must match the authenticated identity.',
      );
      return;
    }

    try {
      const profile = await registerUser(db, caller, new Date());
      if (!profile.isActive || profile.banned) {
        sendApiError(
          req,
          res,
          403,
          'ACCOUNT_DISABLED',
          'This account is disabled.',
        );
        return;
      }
      logSafe('register_ok', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'register',
      });
      res.status(200).json(profile);
    } catch (err) {
      logSafe('register_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'register',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Registration failed.');
    }
  });

  /**
   * GET /v1/auth/me
   *
   * Identity is derived from the verified token. Query params like ?userId=
   * are never used as authority.
   */
  router.get('/me', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }

    void req.query.userId;
    void req.body?.uid;

    try {
      const profile = await getMe(db, caller);
      if (!profile) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      if (!profile.isActive || profile.banned) {
        sendApiError(
          req,
          res,
          403,
          'ACCOUNT_DISABLED',
          'This account is disabled.',
        );
        return;
      }
      res.status(200).json(profile);
    } catch (err) {
      logSafe('me_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'me',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load profile.');
    }
  });

  /**
   * PATCH /v1/auth/profile
   *
   * Caller identity is the verified token uid only. Body uid/role/security
   * fields are rejected. Only displayName and avatarData are written.
   */
  router.patch('/profile', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }

    if (rejectUnknownProfileFields(req, res)) {
      return;
    }

    try {
      const existing = await getMe(db, caller);
      if (!existing) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      if (!existing.isActive || existing.banned) {
        sendApiError(
          req,
          res,
          403,
          'ACCOUNT_DISABLED',
          'This account is disabled.',
        );
        return;
      }

      const profile = await updateProfile(
        db,
        caller,
        (req.body as { displayName?: unknown }).displayName,
        new Date(),
        (req.body as { avatarData?: unknown }).avatarData,
      );
      logSafe('profile_update_ok', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'patch_profile',
        profileComplete: profile.profileComplete,
      });
      res.status(200).json(profile);
    } catch (err) {
      if (err instanceof DisplayNameValidationError) {
        sendApiError(req, res, 400, err.code, err.message);
        return;
      }
      if (err instanceof UserNotFoundError) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      logSafe('profile_update_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'patch_profile',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to update profile.');
    }
  });

  /**
   * POST /v1/auth/mode
   *
   * Switch to Driver / Switch to Passenger. Server-authoritative: guards
   * against unapproved drivers, live bookings on either side, and — on the
   * driver→passenger direction — durably takes the driver offline so a
   * passenger-mode session can never keep broadcasting driver presence.
   */
  router.post('/mode', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      sendApiError(
        req,
        res,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency-Key header (min 8 chars) is required.',
      );
      return;
    }
    const body = req.body;
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
      return;
    }
    const extra = Object.keys(body).filter((k) => !MODE_ALLOWED_KEYS.has(k));
    if (extra.length > 0) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Only mode may be set.');
      return;
    }

    try {
      const profile = await switchMode(
        db,
        caller,
        (body as { mode?: unknown }).mode,
        new Date(),
      );

      // Driver/logistics → passenger: take the operator offline durably so
      // passenger mode can never keep broadcasting presence. Missing drivers
      // doc / already offline are idempotent no-ops inside the availability
      // service.
      const cargoApproved =
        profile.vendorApplications?.cargo?.status === 'approved';
      if (
        profile.activeMode === 'passenger' &&
        (profile.driverStatus === 'approved' || cargoApproved) &&
        driverAvailability
      ) {
        try {
          await driverAvailability.goOffline({
            caller,
            requestId: getRequestId(req),
          });
        } catch (err) {
          // Not an approved driver actor any more — nothing to take offline.
          if (!(err instanceof DriverDomainError)) throw err;
        }
      }

      logSafe('mode_switch_ok', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'switch_mode',
        activeMode: profile.activeMode,
      });
      res.status(200).json(profile);
    } catch (err) {
      if (err instanceof ModeSwitchBlockedError) {
        res.status(err.httpStatus).json({
          error: { code: err.code, message: err.message },
          requestId: getRequestId(req),
          ...(err.activeRideId ? { activeRideId: err.activeRideId } : {}),
        });
        return;
      }
      if (err instanceof UserNotFoundError) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      logSafe('mode_switch_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'switch_mode',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to switch mode.');
    }
  });

  /**
   * POST /v1/auth/operating-role
   *
   * Selects the account's single operating role (Driver XOR Logistics
   * Partner). Only needed for legacy accounts holding BOTH approvals
   * without an operatingRole field — single-role accounts resolve
   * implicitly. Once set the choice is locked.
   */
  router.post('/operating-role', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      sendApiError(
        req,
        res,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency-Key header (min 8 chars) is required.',
      );
      return;
    }
    const body = req.body;
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
      return;
    }
    const extra = Object.keys(body).filter(
      (k) => !OPERATING_ROLE_ALLOWED_KEYS.has(k),
    );
    if (extra.length > 0) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Only role may be set.');
      return;
    }

    try {
      const profile = await setOperatingRole(
        db,
        caller,
        (body as { role?: unknown }).role,
        new Date(),
      );
      logSafe('operating_role_ok', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'operating_role',
        operatingRole: profile.operatingRole,
      });
      res.status(200).json(profile);
    } catch (err) {
      if (err instanceof OperatingRoleError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      if (err instanceof UserNotFoundError) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      logSafe('operating_role_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'operating_role',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to set operating role.');
    }
  });

  /**
   * POST /v1/auth/vendor-application
   *
   * Partner onboarding (cargo / rental host / service provider). uid comes
   * only from the verified token; type is validated; an existing pending or
   * approved application is an idempotent no-op. Status transitions
   * (pending → approved/rejected/suspended) are admin-only writes on the
   * users doc — never accepted from this endpoint.
   */
  router.post('/vendor-application', async (req: AuthedRequest, res) => {
    const caller = req.caller;
    if (!caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return;
    }
    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      sendApiError(
        req,
        res,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency-Key header (min 8 chars) is required.',
      );
      return;
    }
    const body = req.body;
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
      return;
    }
    const extra = Object.keys(body).filter(
      (k) => !VENDOR_APP_ALLOWED_KEYS.has(k),
    );
    if (extra.length > 0) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'Only type, details, vehiclePhotoData and documents may be set.');
      return;
    }

    try {
      const profile = await applyVendorApplication(
        db,
        caller,
        (body as { type?: unknown }).type,
        (body as { details?: unknown }).details,
        new Date(),
        vendorAutoApprove,
        (body as { vehiclePhotoData?: unknown }).vehiclePhotoData,
        (body as { documents?: unknown }).documents,
      );
      logSafe('vendor_application_ok', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'vendor_application',
      });
      res.status(200).json(profile);
    } catch (err) {
      if (err instanceof VendorApplicationError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      if (err instanceof UserNotFoundError) {
        sendApiError(
          req,
          res,
          404,
          'USER_NOT_FOUND',
          'User profile does not exist. Call POST /v1/auth/register.',
        );
        return;
      }
      logSafe('vendor_application_failed', {
        requestId: getRequestId(req),
        uid: caller.uid,
        op: 'vendor_application',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to submit application.');
    }
  });

  return router;
}
