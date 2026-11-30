import type { NextFunction, Request, Response } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { sendApiError, logSafe } from '../http/errors';
import type { AuthedRequest } from '../middleware/auth';
import {
  ADMIN_OPERATORS_COLLECTION,
  ADMIN_ROLES,
  type AdminOperator,
  type AdminRequest,
  type AdminRole,
  type AdminOperatorStatus,
} from './types';

function normalizeOperator(
  uid: string,
  raw: FirebaseFirestore.DocumentData,
): AdminOperator | null {
  const role = typeof raw.role === 'string' ? raw.role : null;
  if (role == null || !(ADMIN_ROLES as readonly string[]).includes(role)) {
    return null;
  }
  const status =
    raw.status === 'active' || raw.status === 'suspended' || raw.status === 'disabled'
      ? (raw.status as AdminOperatorStatus)
      : 'disabled';
  const permissions = Array.isArray(raw.permissions)
    ? raw.permissions.filter((p): p is string => typeof p === 'string')
    : [];
  return {
    uid,
    role: role as AdminRole,
    permissions,
    status,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : null,
    email: typeof raw.email === 'string' ? raw.email : null,
  };
}

/**
 * Loads adminOperators/{uid} for the authenticated caller. Runs AFTER the
 * Firebase ID-token middleware (req.caller must be set). Rejects non-operators
 * and non-active operators.
 */
export function createAdminAuthMiddleware(db: Firestore) {
  return async (
    req: AuthedRequest & AdminRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.caller) {
        sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
        return;
      }
      const snap = await db
        .collection(ADMIN_OPERATORS_COLLECTION)
        .doc(req.caller.uid)
        .get();
      if (!snap.exists) {
        sendApiError(
          req,
          res,
          403,
          'NOT_AN_OPERATOR',
          'Caller has no admin operator record.',
        );
        return;
      }
      const operator = normalizeOperator(req.caller.uid, snap.data() ?? {});
      if (operator == null) {
        sendApiError(
          req,
          res,
          403,
          'OPERATOR_MISCONFIGURED',
          'Admin operator record is invalid.',
        );
        return;
      }
      if (operator.status !== 'active') {
        sendApiError(
          req,
          res,
          403,
          'OPERATOR_SUSPENDED',
          'Admin operator is not active.',
        );
        return;
      }
      if (!operator.permissions.includes('admin.access')) {
        sendApiError(
          req,
          res,
          403,
          'PERMISSION_DENIED',
          'Operator lacks admin.access.',
        );
        return;
      }
      req.admin = operator;
      next();
    } catch (err) {
      logSafe('admin_auth_failure', {
        requestId: (req as Request).headers['x-request-id'] ?? null,
        message: err instanceof Error ? err.message : String(err),
      });
      sendApiError(
        req,
        res,
        500,
        'INTERNAL',
        'Failed to resolve admin operator.',
      );
    }
  };
}

/**
 * Per-route permission gate. Call inside the handler after the admin
 * middleware has populated req.admin.
 */
export function requireAdminPermission(
  req: AdminRequest,
  res: Response,
  permission: string,
): boolean {
  if (req.admin?.permissions.includes(permission)) return true;
  sendApiError(
    req,
    res,
    403,
    'PERMISSION_DENIED',
    `Missing permission: ${permission}.`,
  );
  return false;
}

/** D-09 — fresh-sign-in threshold for step-up protected endpoints. */
export const STEP_UP_MAX_AGE_SEC = 300;

/**
 * Step-up gate for ⬆-marked routes (API spec §Step-up convention / D-09).
 * Requires the Firebase ID token's `auth_time` claim (never `iat`) to be
 * within STEP_UP_MAX_AGE_SEC. Token refresh does not extend auth_time.
 */
export function requireStepUp(
  req: AdminRequest,
  res: Response,
): boolean {
  const authTimeSec = req.caller?.authTimeSec;
  if (
    typeof authTimeSec === 'number' &&
    Number.isFinite(authTimeSec) &&
    Date.now() / 1000 - authTimeSec <= STEP_UP_MAX_AGE_SEC
  ) {
    return true;
  }
  sendApiError(
    req,
    res,
    403,
    'STEP_UP_REQUIRED',
    'This action requires a recent sign-in. Re-authenticate and retry.',
  );
  return false;
}
