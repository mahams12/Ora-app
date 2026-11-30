import { Router } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthedRequest } from '../middleware/auth';
import { getRequestId } from '../http/request_id';
import { sendApiError } from '../http/errors';
import { VendorLifecycleError } from './vendor_lifecycle';
import { VendorService } from './vendor_service';

function sendVendorData(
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

function sendVendorError(
  req: AuthedRequest,
  res: import('express').Response,
  err: unknown,
): void {
  if (err instanceof VendorLifecycleError) {
    sendApiError(req, res, err.httpStatus, err.code, err.message, err.details);
    return;
  }
  sendApiError(req, res, 500, 'INTERNAL', 'Unexpected server error.');
}

/**
 * App-facing vendor endpoints (marketplace plan §2–§3, D-02).
 * Mounted at /v1/vendors behind requireAuth + rateLimit in app.ts.
 */
export function createVendorsRouter(db: Firestore): Router {
  const router = Router();
  const vendors = new VendorService(db);

  function requireCaller(
    req: AuthedRequest,
    res: import('express').Response,
  ): boolean {
    if (!req.caller) {
      sendApiError(req, res, 401, 'UNAUTHENTICATED', 'Not authenticated.');
      return false;
    }
    return true;
  }

  /**
   * POST /v1/vendors/onboarding — submit or resubmit a vendor application.
   * Body: {kind, displayName, businessName?, city, serviceAreas[],
   *        publicContactConsent:true, private:{legalName, cnicNumber,
   *        phone?, email?, businessRegNo?}}
   */
  router.post('/onboarding', async (req: AuthedRequest, res) => {
    if (!requireCaller(req, res)) return;
    try {
      const result = await vendors.submitOnboarding({
        caller: req.caller!,
        body: req.body,
        requestId: getRequestId(req),
      });
      sendVendorData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      sendVendorError(req, res, err);
    }
  });

  /**
   * GET /v1/vendors/status — all vendor profiles owned by the caller.
   */
  router.get('/status', async (req: AuthedRequest, res) => {
    if (!requireCaller(req, res)) return;
    try {
      const roles = await vendors.listForOwner(req.caller!.uid);
      const statuses = await Promise.all(
        roles.map((r) => vendors.applicationStatus(req.caller!.uid, r.kind)),
      );
      sendVendorData(req, res, 200, { vendorRoles: statuses });
    } catch (err) {
      sendVendorError(req, res, err);
    }
  });

  /**
   * GET /v1/vendors/:kind/application-status — single-kind status
   * (D-23 analogue for vendors).
   */
  router.get('/:kind/application-status', async (req: AuthedRequest, res) => {
    if (!requireCaller(req, res)) return;
    try {
      const status = await vendors.applicationStatus(
        req.caller!.uid,
        req.params.kind,
      );
      sendVendorData(req, res, 200, status);
    } catch (err) {
      sendVendorError(req, res, err);
    }
  });

  /**
   * PATCH /v1/vendors/:kind — approved-vendor public profile self-edit.
   * Whitelisted fields only: displayName, businessName, city, serviceAreas.
   */
  router.patch('/:kind', async (req: AuthedRequest, res) => {
    if (!requireCaller(req, res)) return;
    try {
      const result = await vendors.updateProfile({
        caller: req.caller!,
        kindRaw: req.params.kind,
        body: req.body,
        requestId: getRequestId(req),
      });
      sendVendorData(req, res, result.httpStatus, result.body.data);
    } catch (err) {
      sendVendorError(req, res, err);
    }
  });

  return router;
}
