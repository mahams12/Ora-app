import { Router } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { sendApiError } from '../http/errors';
import { getRequestId } from '../http/request_id';
import { createAdminAuthMiddleware, requireAdminPermission, requireStepUp } from './admin_auth';
import type { AdminRequest } from './types';
import {
  ADMIN_OPERATORS_COLLECTION,
  ADMIN_ROLES,
  ROLE_DEFAULT_PERMISSIONS,
} from './types';
import { AdminDashboardService } from './dashboard_service';
import { AdminDriversService } from './drivers_service';
import { GeoProjectionService } from '../geo/geo_projection';
import type { GeoStoreClient } from '../geo/types';
import { AdminOperatorsService, OperatorError } from './operators_service';
import { AdminUsersService } from './users_service';
import type { UserMutationResult } from './users_service';
import { AdminRidesService } from './rides_service';
import { buildRidesPdf } from './rides_export';
import { AdminConfigService } from './config_service';
import { AdminDisputesService } from './disputes_service';
import { AdminFinanceService } from './finance_service';
import { AdminReportsService } from './reports_service';
import {
  listAdminNotifications,
  markNotificationsRead,
} from './notifications';
import { AdminVendorsService } from './vendors_service';
import { writeAuditLog } from './audit';
import { RideDomainError } from '../rides/types';
import { WALLET_CONFIG, WALLET_CONFIG_DOC } from '../wallet/types';
import {
  offlineDriversBelowMinimum,
  parseWalletConfig,
} from '../wallet/wallet';
import {
  adminGetListing,
  adminListListings,
  adminModerateListing,
  publicListing,
  type AdminListingAction,
} from '../marketplace/rental_listing_service';
import {
  adminGetServiceListing,
  adminListServiceListings,
  adminModerateServiceListing,
  publicServiceListing,
  type AdminServiceListingAction,
} from '../marketplace/service_listing_service';
import {
  adminListCategoryRequests,
  adminReviewCategoryRequest,
  publicCategoryRequest,
} from '../marketplace/service_category_service';
import {
  adminGetBooking,
  adminListBookings,
  publicBooking,
} from '../marketplace/rental_booking_service';
import {
  listListingReviews,
  listProviderReviews,
  publicReview,
} from '../marketplace/service_review_service';
import { ADMIN_AUDIT_LOGS_COLLECTION } from './audit';

/**
 * /v1/admin — admin console API (ORA_ADMIN_API_SPECIFICATION.md).
 * Mounted behind requireAuth + rateLimit in app.ts; the admin-auth
 * middleware here layers operator gating on top of Firebase auth.
 */
export function createAdminRouter(
  db: Firestore,
  auth: Auth,
  geoStore: GeoStoreClient | null = null,
): Router {
  const router = Router();
  const adminAuth = createAdminAuthMiddleware(db);
  const dashboard = new AdminDashboardService(db);
  const operators = new AdminOperatorsService(db, auth);
  const drivers = new AdminDriversService(
    db,
    new GeoProjectionService(geoStore),
  );
  const users = new AdminUsersService(db, auth);
  const rides = new AdminRidesService(db);
  const config = new AdminConfigService(db);
  const disputes = new AdminDisputesService(db);
  const finance = new AdminFinanceService(db);
  const reports = new AdminReportsService(db);
  const vendors = new AdminVendorsService(db);

  /** GET /v1/admin/me — caller operator profile (admin-web bootstrap). */
  router.get('/me', adminAuth, (req: AdminRequest, res) => {
    const op = req.admin;
    if (!op) {
      sendApiError(req, res, 500, 'INTERNAL', 'Operator resolution failed.');
      return;
    }
    res.status(200).json({
      data: {
        uid: op.uid,
        displayName: op.displayName,
        email: op.email,
        role: op.role,
        permissions: op.permissions,
        status: op.status,
      },
    });
  });

  /** GET /v1/admin/meta — role catalog + defaults (Add Admin modal). */
  router.get('/meta', adminAuth, (req: AdminRequest, res) => {
    res.status(200).json({
      data: {
        roles: ADMIN_ROLES.map((r) => ({
          role: r,
          defaultPermissions: [...ROLE_DEFAULT_PERMISSIONS[r]],
        })),
      },
    });
  });

  /** GET /v1/admin/dashboard — composite dashboard payload (dashboard.read). */
  router.get('/dashboard', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'dashboard.read')) return;
    try {
      const payload = await dashboard.getDashboard();
      res.status(200).json({ data: payload });
    } catch (err) {
      sendApiError(
        req,
        res,
        500,
        'INTERNAL',
        'Failed to compute dashboard metrics.',
        {
          message: err instanceof Error ? err.message : String(err),
        },
      );
    }
  });

  /** GET /v1/admin/drivers — directory + stats (drivers.read). */
  router.get('/drivers', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'drivers.read')) return;
    try {
      const result = await drivers.list({
        status:
          typeof req.query.status === 'string' ? req.query.status : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        availabilityState:
          typeof req.query.availabilityState === 'string'
            ? req.query.availabilityState
            : undefined,
        homeCity:
          typeof req.query.homeCity === 'string'
            ? req.query.homeCity
            : undefined,
        category:
          typeof req.query.category === 'string'
            ? req.query.category
            : undefined,
        role:
          typeof req.query.role === 'string' ? req.query.role : undefined,
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list drivers.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/drivers/applications — review queue (drivers.review.read). */
  router.get(
    '/drivers/applications',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.review.read')) return;
      try {
        res
          .status(200)
          .json({ data: { applications: await drivers.applications() } });
      } catch (err) {
        sendApiError(
          req,
          res,
          500,
          'INTERNAL',
          'Failed to load applications.',
          { message: err instanceof Error ? err.message : String(err) },
        );
      }
    },
  );

  /** GET /v1/admin/drivers/:driverId — driver 360 (drivers.review.read). */
  router.get('/drivers/:driverId', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'drivers.review.read')) return;
    try {
      const unmask = req.admin!.permissions.includes('drivers.review.pii');
      res
        .status(200)
        .json({ data: await drivers.detail(req.params.driverId, unmask) });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load driver.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const driverAction =
    (
      permission: string,
      action: string,
      run: (opUid: string, driverId: string, body: Record<string, unknown>) => Promise<void>,
      stepUp = false,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      if (stepUp && !requireStepUp(req, res)) return;
      const driverId = req.params.driverId;
      try {
        await run(req.admin!.uid, driverId, req.body ?? {});
        await writeAuditLog(db, req, req.admin!, {
          action,
          targetType: 'driver',
          targetId: driverId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
        });
        res.status(200).json({ data: { ok: true } });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Driver action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  router.post(
    '/drivers/:driverId/approve',
    adminAuth,
    driverAction('drivers.approve', 'driver.approve', (u, d, b) =>
      drivers.approve(u, d, b),
    ),
  );
  router.post(
    '/drivers/:driverId/reject',
    adminAuth,
    driverAction('drivers.reject', 'driver.reject', (u, d, b) =>
      drivers.reject(u, d, b),
    ),
  );
  router.post(
    '/drivers/:driverId/request-info',
    adminAuth,
    driverAction('drivers.review', 'driver.request_info', (u, d, b) =>
      drivers.requestInfo(u, d, b),
    ),
  );
  router.post(
    '/drivers/:driverId/reopen',
    adminAuth,
    driverAction('drivers.review', 'driver.reopen', (u, d, b) =>
      drivers.reopen(u, d, b),
    ),
  );
  router.post(
    '/drivers/:driverId/suspend',
    adminAuth,
    driverAction('drivers.suspend', 'driver.suspend', (u, d, b) =>
      drivers.suspend(u, d, b),
    true),
  );
  router.post(
    '/drivers/:driverId/reactivate',
    adminAuth,
    driverAction('drivers.suspend', 'driver.reactivate', (u, d) =>
      drivers.reactivate(u, d),
    ),
  );
  router.post(
    '/drivers/:driverId/force-offline',
    adminAuth,
    driverAction('drivers.suspend', 'driver.force_offline', (u, d, b) =>
      drivers.forceOffline(u, d, b),
    ),
  );
  /** POST /v1/admin/drivers/:driverId/unrestrict — clears the admin
   * availability restriction. Does NOT put the driver online. */
  router.post(
    '/drivers/:driverId/unrestrict',
    adminAuth,
    driverAction(
      'drivers.suspend',
      'driver.clear_availability_restriction',
      (u, d) => drivers.clearAvailabilityRestriction(u, d),
    ),
  );

  /** PATCH /v1/admin/drivers/:driverId — operational fields (drivers.write). */
  router.patch(
    '/drivers/:driverId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.write')) return;
      try {
        const result = await drivers.patchFields(
          req.admin!.uid,
          req.params.driverId,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'driver.update',
          targetType: 'driver',
          targetId: req.params.driverId,
          newState: result.changed,
        });
        res.status(200).json({ data: result });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Driver update failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/drivers/:driverId/rides — ride history (drivers.read). */
  router.get(
    '/drivers/:driverId/rides',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.read')) return;
      try {
        res.status(200).json({
          data: await drivers.driverRides(
            req.params.driverId,
            typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
          ),
        });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load rides.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/drivers/:driverId/ratings — ratings received (drivers.read). */
  router.get(
    '/drivers/:driverId/ratings',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.read')) return;
      try {
        res
          .status(200)
          .json({ data: await drivers.driverRatings(req.params.driverId) });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load ratings.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/drivers/:driverId/notes — internal notes (drivers.read). */
  router.get(
    '/drivers/:driverId/notes',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.read')) return;
      try {
        res
          .status(200)
          .json({ data: await drivers.notes(req.params.driverId) });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load notes.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** POST /v1/admin/drivers/:driverId/notes — append-only note (drivers.write, D-12). */
  router.post(
    '/drivers/:driverId/notes',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'drivers.write')) return;
      try {
        const result = await drivers.addNote(
          req.admin!.uid,
          req.params.driverId,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'note.add',
          targetType: 'driver',
          targetId: req.params.driverId,
        });
        res.status(201).json({ data: result });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to add note.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /**
   * Marketplace vendor admin (spec §vendors, D-02). Review mutations carry
   * expectedApplicationVersion through the shared vendor lifecycle.
   * /applications routes are registered BEFORE /vendors/:vendorId.
   */
  const vendorAction =
    (
      permission: string,
      action: string,
      run: (opUid: string, vendorId: string, body: Record<string, unknown>) => Promise<void>,
      stepUp = false,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      if (stepUp && !requireStepUp(req, res)) return;
      const vendorId = req.params.vendorId;
      try {
        await run(req.admin!.uid, vendorId, {
          ...(req.body ?? {}),
          requestId: getRequestId(req),
        });
        await writeAuditLog(db, req, req.admin!, {
          action,
          targetType: 'vendor',
          targetId: vendorId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
        });
        res.status(200).json({ data: { ok: true } });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message, err.details);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Vendor action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  /** GET /v1/admin/vendors/applications — review queue (vendors.review.read). */
  router.get(
    '/vendors/applications',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.review.read')) return;
      try {
        const applications = await vendors.applications({
          kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
        });
        res.status(200).json({ data: { applications } });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load applications.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/vendors/applications/:vendorId — full application (PII-gated). */
  router.get(
    '/vendors/applications/:vendorId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.review.read')) return;
      try {
        const unmask = req.admin!.permissions.includes('vendors.review.pii');
        const data = await vendors.applicationDetail(
          req.params.vendorId,
          unmask,
        );
        if (unmask) {
          await writeAuditLog(db, req, req.admin!, {
            action: 'vendor.view_sensitive',
            targetType: 'vendor',
            targetId: req.params.vendorId,
          });
        }
        res.status(200).json({ data });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load application.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  router.post(
    '/vendors/applications/:vendorId/approve',
    adminAuth,
    vendorAction('vendors.approve', 'vendor.approve', (u, v, b) =>
      vendors.approve(u, v, b),
    ),
  );
  router.post(
    '/vendors/applications/:vendorId/reject',
    adminAuth,
    vendorAction('vendors.reject', 'vendor.reject', (u, v, b) =>
      vendors.reject(u, v, b),
    ),
  );
  router.post(
    '/vendors/applications/:vendorId/request-info',
    adminAuth,
    vendorAction('vendors.review', 'vendor.request_info', (u, v, b) =>
      vendors.requestInfo(u, v, b),
    ),
  );
  router.post(
    '/vendors/applications/:vendorId/reopen',
    adminAuth,
    vendorAction('vendors.review', 'vendor.reopen', (u, v, b) =>
      vendors.reopen(u, v, b),
    ),
  );

  /** GET /v1/admin/vendors — vendor directory (vendors.read). */
  router.get('/vendors', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const result = await vendors.list({
        kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
        status:
          typeof req.query.status === 'string' ? req.query.status : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list vendors.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/vendors/:vendorId — vendor 360 (vendors.read; PII gated). */
  router.get('/vendors/:vendorId', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const unmask = req.admin!.permissions.includes('vendors.review.pii');
      const data = await vendors.detail(req.params.vendorId, unmask);
      if (unmask) {
        await writeAuditLog(db, req, req.admin!, {
          action: 'vendor.view_sensitive',
          targetType: 'vendor',
          targetId: req.params.vendorId,
        });
      }
      res.status(200).json({ data });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load vendor.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.post(
    '/vendors/:vendorId/suspend',
    adminAuth,
    vendorAction(
      'vendors.suspend',
      'vendor.suspend',
      (u, v, b) => vendors.suspend(u, v, b),
      true,
    ),
  );
  router.post(
    '/vendors/:vendorId/reactivate',
    adminAuth,
    vendorAction('vendors.suspend', 'vendor.reactivate', (u, v, b) =>
      vendors.reactivate(u, v, b),
    ),
  );
  /**
   * Vendor-side availability control — logistics partners are vendors but
   * their online state lives on drivers/{ownerUid}, so both actions resolve
   * the vendor doc's ownerUid and reuse the drivers service. force-offline
   * sets the admin restriction flag; unrestrict clears it without putting
   * the vendor online.
   */
  const resolveVendorOwner = async (vendorId: string): Promise<string> => {
    const snap = await db.collection('vendors').doc(vendorId).get();
    const owner = snap.exists ? snap.data()?.ownerUid : null;
    if (typeof owner !== 'string' || !owner) {
      throw new OperatorError('NOT_FOUND', 404, 'Vendor not found.');
    }
    return owner;
  };
  router.post(
    '/vendors/:vendorId/force-offline',
    adminAuth,
    vendorAction('vendors.suspend', 'vendor.force_offline', async (u, v, b) =>
      drivers.forceOffline(u, await resolveVendorOwner(v), b),
    ),
  );
  router.post(
    '/vendors/:vendorId/unrestrict',
    adminAuth,
    vendorAction(
      'vendors.suspend',
      'vendor.clear_availability_restriction',
      async (u, v) =>
        drivers.clearAvailabilityRestriction(u, await resolveVendorOwner(v)),
    ),
  );

  /** PATCH /v1/admin/vendors/:vendorId — operational fields (vendors.write). */
  router.patch(
    '/vendors/:vendorId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.write')) return;
      try {
        const result = await vendors.patchFields(
          req.admin!.uid,
          req.params.vendorId,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'vendor.update',
          targetType: 'vendor',
          targetId: req.params.vendorId,
          newState: result.changed,
        });
        res.status(200).json({ data: result });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Vendor update failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/vendors/:vendorId/notes — internal notes (vendors.read). */
  router.get(
    '/vendors/:vendorId/notes',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.read')) return;
      try {
        res
          .status(200)
          .json({ data: await vendors.notes(req.params.vendorId) });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load notes.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** POST /v1/admin/vendors/:vendorId/notes — append-only note (vendors.write). */
  router.post(
    '/vendors/:vendorId/notes',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.write')) return;
      try {
        const result = await vendors.addNote(
          req.admin!.uid,
          req.params.vendorId,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'note.add',
          targetType: 'vendor',
          targetId: req.params.vendorId,
        });
        res.status(201).json({ data: result });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to add note.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /**
   * Ops notifications feed — new listings, pending edits and registrations
   * surface here so nothing publishes silently.
   */
  router.get('/notifications', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const result = await listAdminNotifications(db, {
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
        unreadOnly: req.query.unread === 'true',
      });
      res.status(200).json({ data: result });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load notifications.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.post(
    '/notifications/read',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.read')) return;
      try {
        const ids = req.body?.ids;
        await markNotificationsRead(
          db,
          Array.isArray(ids) ? ids.filter((i) => typeof i === 'string') : 'all',
        );
        res.status(200).json({ data: { ok: true } });
      } catch (err) {
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to mark notifications.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /**
   * GET /v1/admin/audit — read-only audit trail (audit.read). Append-only
   * log written by writeAuditLog; this is the only read surface. Optional
   * targetType/targetId filters scope the history to one entity.
   */
  router.get('/audit', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'audit.read')) return;
    try {
      const limitRaw =
        typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;
      const limit = Math.min(Math.max(limitRaw || 50, 1), 200);
      const targetType =
        typeof req.query.targetType === 'string' ? req.query.targetType : null;
      const targetId =
        typeof req.query.targetId === 'string' ? req.query.targetId : null;
      const adminUid =
        typeof req.query.adminUid === 'string' ? req.query.adminUid : null;
      const action =
        typeof req.query.action === 'string' ? req.query.action : null;
      let q: FirebaseFirestore.Query = db
        .collection(ADMIN_AUDIT_LOGS_COLLECTION)
        .orderBy('createdAt', 'desc')
        .limit(limit);
      // Filtered reads drop orderBy (avoids composite-index requirements) —
      // results are re-sorted in memory below, matching the existing
      // targetId path.
      const filters: Array<[string, string]> = [];
      if (targetType && targetId) {
        filters.push(['targetType', targetType], ['targetId', targetId]);
      } else if (targetId) {
        filters.push(['targetId', targetId]);
      }
      if (adminUid) filters.push(['adminUid', adminUid]);
      if (action) filters.push(['action', action]);
      if (filters.length) {
        q = filters.reduce(
          (acc, [field, value]) => acc.where(field, '==', value),
          db.collection(ADMIN_AUDIT_LOGS_COLLECTION) as FirebaseFirestore.Query,
        ).limit(limit);
      }
      const snap = await q.get();
      const items = snap.docs
        .map((d) => {
          const x = d.data();
          const ts = x.createdAt;
          return {
            auditId: d.id,
            adminUid: typeof x.adminUid === 'string' ? x.adminUid : null,
            adminRole: typeof x.adminRole === 'string' ? x.adminRole : null,
            action: x.action ?? null,
            targetType: x.targetType ?? null,
            targetId: x.targetId ?? null,
            reason: x.reason ?? null,
            createdAt:
              ts && typeof ts.toDate === 'function'
                ? ts.toDate().toISOString()
                : null,
          };
        })
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      res.status(200).json({ data: { items } });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load audit trail.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /**
   * Rental listing moderation (D-02 marketplace). Distinct surface from
   * vendor approval: a listing carries its own status machine and every
   * mutation requires expectedListingVersion.
   */
  router.get('/rental/listings', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const result = await adminListListings(db, {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        vendorId:
          typeof req.query.vendorId === 'string' ? req.query.vendorId : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        propertyType:
          typeof req.query.propertyType === 'string'
            ? req.query.propertyType
            : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        pendingEdit:
          typeof req.query.pendingEdit === 'string'
            ? req.query.pendingEdit
            : undefined,
        limit:
          typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      });
      res.status(200).json({
        data: {
          ...result,
          items: result.items.map((l) => publicListing(l)),
        },
      });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list rental listings.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.get(
    '/rental/listings/:listingId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.read')) return;
      try {
        const listing = await adminGetListing(db, req.params.listingId);
        res.status(200).json({ data: publicListing(listing) });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load listing.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  const listingAction =
    (
      permission: string,
      action: string,
      listingAction: AdminListingAction,
      stepUp = false,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      if (stepUp && !requireStepUp(req, res)) return;
      const listingId = req.params.listingId;
      try {
        const listing = await adminModerateListing(
          db,
          req.admin!.uid,
          listingId,
          listingAction,
          {
            expectedListingVersion:
              typeof req.body?.expectedListingVersion === 'number'
                ? req.body.expectedListingVersion
                : NaN,
            ...(typeof req.body?.reason === 'string'
              ? { reason: req.body.reason }
              : {}),
          },
        );
        await writeAuditLog(db, req, req.admin!, {
          action,
          targetType: 'rental_listing',
          targetId: listingId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
        });
        res.status(200).json({ data: publicListing(listing) });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Listing action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  router.post(
    '/rental/listings/:listingId/approve',
    adminAuth,
    listingAction('vendors.review', 'rental_listing.approve', 'approve'),
  );
  router.post(
    '/rental/listings/:listingId/reject',
    adminAuth,
    listingAction('vendors.review', 'rental_listing.reject', 'reject'),
  );
  router.post(
    '/rental/listings/:listingId/suspend',
    adminAuth,
    listingAction('vendors.suspend', 'rental_listing.suspend', 'suspend'),
  );
  router.post(
    '/rental/listings/:listingId/reactivate',
    adminAuth,
    listingAction('vendors.suspend', 'rental_listing.reactivate', 'reactivate'),
  );

  // ── Services listings moderation — parallel surface, independent state ──

  router.get('/services/listings', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const result = await adminListServiceListings(db, {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        vendorId:
          typeof req.query.vendorId === 'string' ? req.query.vendorId : undefined,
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
        pendingEdit:
          typeof req.query.pendingEdit === 'string'
            ? req.query.pendingEdit
            : undefined,
        limit:
          typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      });
      res.status(200).json({
        data: {
          ...result,
          items: result.items.map((l) => publicServiceListing(l)),
        },
      });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list services listings.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.get(
    '/services/listings/:listingId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.read')) return;
      try {
        const listing = await adminGetServiceListing(db, req.params.listingId);
        // Admin inspection surfaces the split review record — listing-level
        // ratings never merge into provider-level ones (Daraz-style split).
        const [listingReviews, providerReviews] = await Promise.all([
          listListingReviews(db, listing.listingId).catch(() => []),
          listProviderReviews(db, listing.vendorId).catch(() => []),
        ]);
        res.status(200).json({
          data: {
            ...publicServiceListing(listing),
            reviews: {
              listing: listingReviews.map(publicReview),
              provider: providerReviews.map(publicReview),
            },
          },
        });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load listing.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  const serviceListingAction =
    (
      permission: string,
      action: string,
      listingAct: AdminServiceListingAction,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      const listingId = req.params.listingId;
      try {
        const listing = await adminModerateServiceListing(
          db,
          req.admin!.uid,
          listingId,
          listingAct,
          {
            expectedListingVersion:
              typeof req.body?.expectedListingVersion === 'number'
                ? req.body.expectedListingVersion
                : NaN,
            ...(typeof req.body?.reason === 'string'
              ? { reason: req.body.reason }
              : {}),
          },
        );
        await writeAuditLog(db, req, req.admin!, {
          action,
          targetType: 'service_listing',
          targetId: listingId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
        });
        res.status(200).json({ data: publicServiceListing(listing) });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Listing action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  router.post(
    '/services/listings/:listingId/approve',
    adminAuth,
    serviceListingAction('vendors.review', 'service_listing.approve', 'approve'),
  );
  router.post(
    '/services/listings/:listingId/reject',
    adminAuth,
    serviceListingAction('vendors.review', 'service_listing.reject', 'reject'),
  );
  router.post(
    '/services/listings/:listingId/suspend',
    adminAuth,
    serviceListingAction('vendors.suspend', 'service_listing.suspend', 'suspend'),
  );
  router.post(
    '/services/listings/:listingId/reactivate',
    adminAuth,
    serviceListingAction('vendors.suspend', 'service_listing.reactivate', 'reactivate'),
  );

  // ── Services category-access requests ──────────────────────────────────

  router.get('/services/category-requests', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const items = await adminListCategoryRequests(
        db,
        typeof req.query.status === 'string' ? req.query.status : undefined,
      );
      // Join the vendor docs so reviewers see WHO is asking — a raw vendor
      // doc id is meaningless at review time. Batch-fetch in one getAll.
      const vendorRefs = [...new Set(items.map((i) => i.vendorId))].map(
        (id) => db.collection('vendors').doc(id),
      );
      const vendorSnaps = vendorRefs.length
        ? await db.getAll(...vendorRefs)
        : [];
      const vendorNames = new Map<string, { displayName: string | null; businessName: string | null; ownerUid: string | null }>();
      for (const snap of vendorSnaps) {
        if (!snap.exists) continue;
        const d = snap.data()!;
        vendorNames.set(snap.id, {
          displayName:
            typeof d.displayName === 'string' ? d.displayName : null,
          businessName:
            typeof d.businessName === 'string' ? d.businessName : null,
          ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : null,
        });
      }
      res.status(200).json({
        data: {
          items: items.map((r) => ({
            ...publicCategoryRequest(r),
            vendorDisplayName:
              vendorNames.get(r.vendorId)?.displayName ?? null,
            vendorBusinessName:
              vendorNames.get(r.vendorId)?.businessName ?? null,
            ownerUid: vendorNames.get(r.vendorId)?.ownerUid ?? null,
          })),
        },
      });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list category requests.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const categoryRequestAction =
    (action: 'approve' | 'reject') =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, 'vendors.review')) return;
      try {
        const reviewed = await adminReviewCategoryRequest(
          db,
          req.admin!.uid,
          req.params.requestId,
          action,
          {
            expectedVersion:
              typeof req.body?.expectedVersion === 'number'
                ? req.body.expectedVersion
                : NaN,
            ...(typeof req.body?.reason === 'string'
              ? { reason: req.body.reason }
              : {}),
          },
        );
        await writeAuditLog(db, req, req.admin!, {
          action: `service_category_request.${action}`,
          targetType: 'service_category_request',
          targetId: req.params.requestId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
          newState: {
            status: reviewed.status,
            categoryIds: reviewed.categoryIds,
            vendorId: reviewed.vendorId,
          },
        });
        res.status(200).json({ data: publicCategoryRequest(reviewed) });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Category request action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  router.post(
    '/services/category-requests/:requestId/approve',
    adminAuth,
    categoryRequestAction('approve'),
  );
  router.post(
    '/services/category-requests/:requestId/reject',
    adminAuth,
    categoryRequestAction('reject'),
  );

  /**
   * Rental bookings — read-only observability (STEP 6). No status
   * transitions, assignments or payment controls: admins can only inspect.
   * Booking detail opens a customer-facing record so the view is audited.
   */
  router.get('/rental/bookings', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'vendors.read')) return;
    try {
      const result = await adminListBookings(db, {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        vendorId:
          typeof req.query.vendorId === 'string' ? req.query.vendorId : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        listingId:
          typeof req.query.listingId === 'string'
            ? req.query.listingId
            : undefined,
        guestUid:
          typeof req.query.guestUid === 'string' ? req.query.guestUid : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        limit:
          typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        cursor:
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      });
      res.status(200).json({
        data: {
          ...result,
          items: result.items.map((b) => publicBooking(b)),
        },
      });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list bookings.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.get(
    '/rental/bookings/:bookingId',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'vendors.read')) return;
      try {
        const booking = await adminGetBooking(db, req.params.bookingId);
        await writeAuditLog(db, req, req.admin!, {
          action: 'rental_booking.view',
          targetType: 'rental_booking',
          targetId: req.params.bookingId,
        });
        res.status(200).json({ data: publicBooking(booking) });
      } catch (err) {
        if (err instanceof RideDomainError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to load booking.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/users — directory + stats (users.read). */
  router.get('/users', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      const result = await users.list({
        role: typeof req.query.role === 'string' ? req.query.role : undefined,
        status:
          typeof req.query.status === 'string' ? req.query.status : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        driverStatus:
          typeof req.query.driverStatus === 'string' ? req.query.driverStatus : undefined,
        isActive: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
        banned: typeof req.query.banned === 'string' ? req.query.banned : undefined,
        registeredAfter:
          typeof req.query.registeredAfter === 'string' ? req.query.registeredAfter : undefined,
        registeredBefore:
          typeof req.query.registeredBefore === 'string' ? req.query.registeredBefore : undefined,
        cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
        unmask: req.admin!.permissions.includes('users.read_pii'),
      });
      res.status(200).json({ data: result });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list users.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/users/:uid — user 360 (users.read; unmasked only w/ users.read_pii → audited). */
  router.get('/users/:uid', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    const unmask = req.admin!.permissions.includes('users.read_pii');
    try {
      const data = await users.detail(req.params.uid, { unmask });
      if (unmask) {
        await writeAuditLog(db, req, req.admin!, {
          action: 'user.view_sensitive',
          targetType: 'user',
          targetId: req.params.uid,
        });
      }
      res.status(200).json({ data });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load user.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/users/:uid/rides — passenger ride history (users.read). */
  router.get('/users/:uid/rides', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      res.status(200).json({
        data: await users.rides(req.params.uid, {
          cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
          limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        }),
      });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load user rides.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/users/:uid/activity — admin-action timeline (users.read). */
  router.get('/users/:uid/activity', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      res.status(200).json({
        data: await users.activity(req.params.uid, {
          days: typeof req.query.days === 'string' ? Number(req.query.days) : undefined,
        }),
      });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load user activity.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/users/:uid/notes — list notes (users.read). */
  router.get('/users/:uid/notes', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      res.status(200).json({ data: await users.notes(req.params.uid) });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load user notes.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** POST /v1/admin/users/:uid/notes — append note (users.write). */
  router.post('/users/:uid/notes', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.write')) return;
    try {
      const result = await users.addNote(req.admin!.uid, req.params.uid, req.body ?? {});
      await writeAuditLog(db, req, req.admin!, result.audit);
      res.status(200).json({ data: result.data });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to add note.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const userAction =
    (
      permission: string,
      run: (
        uid: string,
        actorUid: string,
        body: Record<string, unknown>,
      ) => Promise<UserMutationResult>,
      stepUp = false,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      if (stepUp && !requireStepUp(req, res)) return;
      try {
        const result = await run(req.params.uid, req.admin!.uid, req.body ?? {});
        await writeAuditLog(db, req, req.admin!, result.audit);
        res.status(200).json({ data: result.data });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message, err.details);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'User action failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

  router.post(
    '/users/:uid/suspend',
    adminAuth,
    userAction('users.suspend', (uid, actor, b) =>
      users.suspend(uid, actor, String(b.reason ?? ''), {
        suspendedUntil: typeof b.suspendedUntil === 'string' ? b.suspendedUntil : undefined,
        days: typeof b.days === 'number' ? b.days : undefined,
        alsoDriver: b.alsoDriver === true,
      }),
    ),
  );
  router.post(
    '/users/:uid/reactivate',
    adminAuth,
    userAction('users.suspend', (uid, actor, b) =>
      users.reactivate(uid, actor, typeof b.reason === 'string' ? b.reason : undefined),
    ),
  );
  router.post(
    '/users/:uid/ban',
    adminAuth,
    userAction('users.ban', (uid, actor, b) =>
      users.ban(uid, actor, String(b.reason ?? ''), {
        acknowledgeActiveRide: b.acknowledgeActiveRide === true,
      }),
    true),
  );
  router.post(
    '/users/:uid/unban',
    adminAuth,
    userAction('users.ban', (uid, actor, b) =>
      users.unban(uid, actor, typeof b.reason === 'string' ? b.reason : undefined),
    ),
  );
  router.post(
    '/users/:uid/deactivate',
    adminAuth,
    userAction('users.deactivate', (uid, actor, b) =>
      users.deactivate(uid, actor, String(b.reason ?? ''), {
        acknowledgeActiveRide: b.acknowledgeActiveRide === true,
      }),
    true),
  );
  router.post(
    '/users/:uid/reset-access',
    adminAuth,
    userAction('users.write', (uid, actor) => users.resetAccess(uid, actor)),
  );

  /** GET /v1/admin/rides — list + stats (rides.read; PII masked unless rides.read_pii). */
  router.get('/rides', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    try {
      const result = await rides.list({
        state: typeof req.query.state === 'string' ? req.query.state : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        serviceType: typeof req.query.serviceType === 'string' ? req.query.serviceType : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        passengerId: typeof req.query.passengerId === 'string' ? req.query.passengerId : undefined,
        driverId: typeof req.query.driverId === 'string' ? req.query.driverId : undefined,
        createdAfter: typeof req.query.createdAfter === 'string' ? req.query.createdAfter : undefined,
        createdBefore: typeof req.query.createdBefore === 'string' ? req.query.createdBefore : undefined,
        fareMinMinor: typeof req.query.fareMinMinor === 'string' ? Number(req.query.fareMinMinor) : undefined,
        fareMaxMinor: typeof req.query.fareMaxMinor === 'string' ? Number(req.query.fareMaxMinor) : undefined,
        cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
        unmask: req.admin!.permissions.includes('rides.read_pii'),
      });
      res.status(200).json({ data: result });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list rides.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/rides/active — non-terminal ops monitor (rides.read). */
  router.get('/rides/active', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    try {
      res.status(200).json({ data: await rides.active() });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load active rides.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /**
   * GET /v1/admin/rides/export?ids=a,b,c — professional PDF record of one or
   * more bookings (rides.read). Names unmask only with rides.read_pii; every
   * export is audit-logged since it carries PII either way.
   */
  router.get('/rides/export', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    const ids = String(req.query.ids ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (!ids.length) {
      sendApiError(req, res, 400, 'VALIDATION_ERROR', 'ids is required (comma-separated ride ids, max 100).');
      return;
    }
    const unmask = req.admin!.permissions.includes('rides.read_pii');
    try {
      const details = [];
      for (const id of ids) {
        details.push(await rides.detail(id, { unmask }));
      }
      const pdf = await buildRidesPdf(details, req.admin!.email ?? req.admin!.uid);
      await writeAuditLog(db, req, req.admin!, {
        action: 'ride.export',
        targetType: 'ride',
        targetId: ids.join(','),
      });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ora-bookings-${stamp}.pdf"`,
      );
      res.status(200).send(pdf);
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to export rides.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/rides/:rideId — ride detail (rides.read; unmasked only w/ rides.read_pii → audited). */
  router.get('/rides/:rideId', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    const unmask = req.admin!.permissions.includes('rides.read_pii');
    try {
      const data = await rides.detail(req.params.rideId, { unmask });
      if (unmask) {
        await writeAuditLog(db, req, req.admin!, {
          action: 'ride.view_sensitive',
          targetType: 'ride',
          targetId: req.params.rideId,
        });
      }
      res.status(200).json({ data });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load ride.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** POST /v1/admin/rides/:rideId/force-cancel — admin cancel (rides.cancel). */
  router.post(
    '/rides/:rideId/force-cancel',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'rides.cancel')) return;
      if (!requireStepUp(req, res)) return;
      try {
        const data = await rides.forceCancel(
          req.params.rideId,
          req.admin!.uid,
          String(req.body?.reason ?? ''),
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'ride.force_cancel',
          targetType: 'ride',
          targetId: req.params.rideId,
          ...(typeof req.body?.reason === 'string'
            ? { reason: req.body.reason }
            : {}),
        });
        res.status(200).json({ data });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Force-cancel failed.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/pricing-rules — list pricing rules (config.read). */
  router.get('/pricing-rules', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'config.read')) return;
    try {
      res.status(200).json({ data: await config.pricingRules() });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list pricing rules.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** PUT /v1/admin/pricing-rules/:city/:category — validated upsert (config.write). */
  router.put(
    '/pricing-rules/:city/:category',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'config.write')) return;
      if (!requireStepUp(req, res)) return;
      try {
        const result = await config.upsertPricingRule(
          req.params.city,
          req.params.category,
          req.admin!.uid,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'config.pricing_rule.upsert',
          targetType: 'config',
          targetId: `${req.params.city}_${req.params.category}`,
          previousState: result.previous ?? undefined,
          newState: result.next,
        });
        res.status(200).json({ data: result.next });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to upsert pricing rule.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/wallet-config — resolved wallet configuration (config.read). */
  router.get('/wallet-config', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'config.read')) return;
    try {
      const snap = await db
        .collection(WALLET_CONFIG)
        .doc(WALLET_CONFIG_DOC)
        .get();
      res.status(200).json({
        data: parseWalletConfig(snap.exists ? snap.data() : null),
      });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load wallet config.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /**
   * PUT /v1/admin/wallet-config — update the rental listing publish/edit fee
   * (config.write + step-up). Only `rentalListingFeePoints` is mutable here;
   * every other wallet key is left untouched. Takes effect on the next
   * vendor publish/edit — operations in flight keep their transaction-time
   * snapshot.
   */
  router.put('/wallet-config', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'config.write')) return;
    if (!requireStepUp(req, res)) return;
    try {
      // Independently mutable per-module listing fees — rental and services
      // never share fee policy. commissionBps sets the per-role percentage
      // commission charged on completed bookings. At least one of these
      // must be present per request.
      const feeKeys = ['rentalListingFeePoints', 'serviceListingFeePoints'] as const;
      const patch: Record<string, unknown> = {};
      for (const key of feeKeys) {
        const raw = req.body?.[key];
        if (raw === undefined) continue;
        if (
          typeof raw !== 'number' ||
          !Number.isInteger(raw) ||
          raw < 0 ||
          raw > 1_000_000
        ) {
          sendApiError(
            req,
            res,
            400,
            'VALIDATION_ERROR',
            `${key} must be an integer between 0 and 1,000,000.`,
          );
          return;
        }
        patch[key] = raw;
      }
      // commissionBps: {driver, cargo, rental, service} — basis points each
      // (100 = 1%, 10000 = 100%). Merges over the existing per-role map.
      const bpsRaw = req.body?.commissionBps;
      if (bpsRaw !== undefined) {
        const roles = ['driver', 'cargo', 'rental', 'service'] as const;
        if (typeof bpsRaw !== 'object' || bpsRaw === null) {
          sendApiError(
            req,
            res,
            400,
            'VALIDATION_ERROR',
            'commissionBps must be an object keyed by partner role.',
          );
          return;
        }
        const bps: Record<string, number> = {};
        for (const role of roles) {
          const v = bpsRaw[role];
          if (v === undefined) continue;
          if (
            typeof v !== 'number' ||
            !Number.isInteger(v) ||
            v < 0 ||
            v > 10_000
          ) {
            sendApiError(
              req,
              res,
              400,
              'VALIDATION_ERROR',
              `commissionBps.${role} must be an integer between 0 and 10,000.`,
            );
            return;
          }
          bps[role] = v;
        }
        if (Object.keys(bps).length === 0) {
          sendApiError(
            req,
            res,
            400,
            'VALIDATION_ERROR',
            'commissionBps must set at least one of: driver, cargo, rental, service.',
          );
          return;
        }
        const beforeSnapForBps = await db
          .collection(WALLET_CONFIG)
          .doc(WALLET_CONFIG_DOC)
          .get();
        const current = parseWalletConfig(
          beforeSnapForBps.exists ? beforeSnapForBps.data() : null,
        );
        patch.commissionBps = { ...current.commissionBps, ...bps };
      }
      // minOnlineBalanceMinor — smallest wallet balance (paisa) that lets a
      // driver/logistics partner go/stay online. Dropping it below takes
      // effect on the next go-online or wallet debit.
      const minOnlineRaw = req.body?.minOnlineBalanceMinor;
      if (minOnlineRaw !== undefined) {
        if (
          typeof minOnlineRaw !== 'number' ||
          !Number.isInteger(minOnlineRaw) ||
          minOnlineRaw < 0 ||
          minOnlineRaw > 100_000_000
        ) {
          sendApiError(
            req,
            res,
            400,
            'VALIDATION_ERROR',
            'minOnlineBalanceMinor must be an integer between 0 and 100,000,000.',
          );
          return;
        }
        patch.minOnlineBalanceMinor = minOnlineRaw;
      }
      if (Object.keys(patch).length === 0) {
        sendApiError(
          req,
          res,
          400,
          'VALIDATION_ERROR',
          'Provide rentalListingFeePoints, serviceListingFeePoints, commissionBps, and/or minOnlineBalanceMinor.',
        );
        return;
      }
      const ref = db.collection(WALLET_CONFIG).doc(WALLET_CONFIG_DOC);
      const beforeSnap = await ref.get();
      const before = parseWalletConfig(
        beforeSnap.exists ? beforeSnap.data() : null,
      );
      await ref.set(
        {
          ...patch,
          updatedBy: req.admin!.uid,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      const next = parseWalletConfig((await ref.get()).data() ?? null);
      // Threshold changes apply to accounts already online — sweep any
      // online driver/partner whose balance is now below the minimum so a
      // raise takes effect immediately, not only on the next debit.
      // Per-driver transactions keep the check race-safe.
      let sweptOfflineDrivers = 0;
      if (patch.minOnlineBalanceMinor !== undefined) {
        sweptOfflineDrivers = await offlineDriversBelowMinimum(
          db,
          next.minOnlineBalanceMinor,
        );
      }
      await writeAuditLog(db, req, req.admin!, {
        action: 'config.wallet.update',
        targetType: 'config',
        targetId: 'walletConfig/global',
        previousState: Object.fromEntries(
          Object.keys(patch).map((k) => [
            k,
            before[k as keyof typeof before],
          ]),
        ),
        newState: {
          ...Object.fromEntries(
            Object.keys(patch).map((k) => [k, next[k as keyof typeof next]]),
          ),
          ...(patch.minOnlineBalanceMinor !== undefined
            ? { sweptOfflineDrivers }
            : {}),
        },
      });
      res
        .status(200)
        .json({ data: { ...next, sweptOfflineDrivers } });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to update wallet config.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/disputes — open queue + stats (disputes.read). */
  router.get('/disputes', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'disputes.read')) return;
    try {
      const result = await disputes.list({
        status:
          typeof req.query.status === 'string' ? req.query.status : undefined,
        category:
          typeof req.query.category === 'string'
            ? req.query.category
            : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        limit:
          typeof req.query.limit === 'string'
            ? Number(req.query.limit)
            : undefined,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list disputes.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/disputes/:id — detail + ride context (disputes.read). */
  router.get('/disputes/:id', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'disputes.read')) return;
    try {
      res.status(200).json({ data: await disputes.detail(req.params.id) });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to load dispute.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** POST /v1/admin/disputes/:id/resolve — resolve/dismiss (disputes.write). */
  router.post(
    '/disputes/:id/resolve',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'disputes.write')) return;
      if (!requireStepUp(req, res)) return;
      try {
        const data = await disputes.resolve(
          req.params.id,
          req.admin!.uid,
          req.body ?? {},
        );
        await writeAuditLog(db, req, req.admin!, {
          action: 'dispute.resolve',
          targetType: 'dispute',
          targetId: req.params.id,
          newState: { resolution: req.body?.resolution },
        });
        res.status(200).json({ data });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to resolve dispute.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** GET /v1/admin/finance — read-only aggregates (finance.read, D-20). */
  router.get('/finance', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'finance.read')) return;
    try {
      const days =
        typeof req.query.days === 'string' ? Number(req.query.days) : undefined;
      res.status(200).json({ data: await finance.overview(days) });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to compute finance.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/reports/overview — Reports screen aggregates (dashboard.read). */
  router.get('/reports/overview', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'dashboard.read')) return;
    try {
      const days =
        typeof req.query.days === 'string' ? Number(req.query.days) : undefined;
      res.status(200).json({ data: await reports.overview(days) });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to compute report.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/reports/:report — bounded named reports (dashboard.read). */
  router.get('/reports/:report', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'dashboard.read')) return;
    try {
      const data = await reports.named(
        req.params.report,
        typeof req.query.from === 'string' ? req.query.from : undefined,
        typeof req.query.to === 'string' ? req.query.to : undefined,
      );
      res.status(200).json({ data });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to run report.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/operators — operator list (operators.read). */
  router.get('/operators', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'operators.read')) return;
    try {
      res.status(200).json({ data: { operators: await operators.list() } });
    } catch (err) {
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list operators.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** POST /v1/admin/operators — create grant + invite (operators.write). */
  router.post('/operators', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'operators.write')) return;
    if (!requireStepUp(req, res)) return;
    try {
      const result = await operators.create(req.admin!, req.body ?? {});
      await writeAuditLog(db, req, req.admin!, {
        action: 'operator.create',
        targetType: 'operator',
        targetId: result.operator.uid,
        newState: {
          role: result.operator.role,
          permissions: result.operator.permissions,
          authUserCreated: result.authUserCreated,
          emailSent: result.emailSent,
        },
      });
      res.status(201).json({ data: result });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to create operator.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** PATCH /v1/admin/operators/:uid — update grant (operators.write). */
  router.patch('/operators/:uid', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'operators.write')) return;
    if (!requireStepUp(req, res)) return;
    try {
      const result = await operators.update(
        req.admin!,
        req.params.uid,
        req.body ?? {},
      );
      if (result.changed) {
        await writeAuditLog(db, req, req.admin!, {
          action: 'operator.update',
          targetType: 'operator',
          targetId: req.params.uid,
          previousState: result.previous,
          newState: result.next,
        });
      }
      res.status(200).json({
        data: { changed: result.changed !== null },
      });
    } catch (err) {
      if (err instanceof OperatorError) {
        sendApiError(req, res, err.httpStatus, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to update operator.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** DELETE /v1/admin/operators/:uid — remove grant + auth user (operators.write). */
  router.delete(
    '/operators/:uid',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'operators.write')) return;
      if (!requireStepUp(req, res)) return;
      try {
        await operators.remove(req.admin!, req.params.uid);
        await writeAuditLog(db, req, req.admin!, {
          action: 'operator.delete',
          targetType: 'operator',
          targetId: req.params.uid,
        });
        res.status(200).json({ data: { deleted: true } });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to delete operator.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  /** POST /v1/admin/operators/:uid/disable — revoke grant (operators.write). */
  router.post(
    '/operators/:uid/disable',
    adminAuth,
    async (req: AdminRequest, res) => {
      if (!requireAdminPermission(req, res, 'operators.write')) return;
      if (!requireStepUp(req, res)) return;
      try {
        await operators.disable(req.admin!, req.params.uid);
        await writeAuditLog(db, req, req.admin!, {
          action: 'operator.disable',
          targetType: 'operator',
          targetId: req.params.uid,
        });
        res.status(200).json({ data: { disabled: true } });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
          return;
        }
        sendApiError(req, res, 500, 'INTERNAL', 'Failed to disable operator.', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  return router;
}
