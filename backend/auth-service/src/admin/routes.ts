import { Router } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { sendApiError } from '../http/errors';
import { createAdminAuthMiddleware, requireAdminPermission, requireStepUp } from './admin_auth';
import type { AdminRequest } from './types';
import { ADMIN_ROLES, ROLE_DEFAULT_PERMISSIONS } from './types';
import { AdminDashboardService } from './dashboard_service';
import { AdminDriversService } from './drivers_service';
import { AdminOperatorsService, OperatorError } from './operators_service';
import { AdminUsersService } from './users_service';
import { AdminRidesService } from './rides_service';
import { AdminConfigService } from './config_service';
import { AdminDisputesService } from './disputes_service';
import { AdminFinanceService } from './finance_service';
import { AdminReportsService } from './reports_service';
import { writeAuditLog } from './audit';

/**
 * /v1/admin — admin console API (ORA_ADMIN_API_SPECIFICATION.md).
 * Mounted behind requireAuth + rateLimit in app.ts; the admin-auth
 * middleware here layers operator gating on top of Firebase auth.
 */
export function createAdminRouter(db: Firestore, auth: Auth): Router {
  const router = Router();
  const adminAuth = createAdminAuthMiddleware(db);
  const dashboard = new AdminDashboardService(db);
  const operators = new AdminOperatorsService(db, auth);
  const drivers = new AdminDriversService(db);
  const users = new AdminUsersService(db, auth);
  const rides = new AdminRidesService(db);
  const config = new AdminConfigService(db);
  const disputes = new AdminDisputesService(db);
  const finance = new AdminFinanceService(db);
  const reports = new AdminReportsService(db);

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

  /** GET /v1/admin/users — directory + stats (users.read). */
  router.get('/users', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      const result = await users.list({
        role: typeof req.query.role === 'string' ? req.query.role : undefined,
        status:
          typeof req.query.status === 'string' ? req.query.status : undefined,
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
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list users.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/users/:uid — user 360 (users.read). */
  router.get('/users/:uid', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'users.read')) return;
    try {
      res.status(200).json({ data: await users.detail(req.params.uid) });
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

  const userAction =
    (
      permission: string,
      run: (
        uid: string,
        actorUid: string,
        requestId: string,
        body: Record<string, unknown>,
      ) => Promise<unknown>,
      stepUp = false,
    ) =>
    async (req: AdminRequest, res: import('express').Response) => {
      if (!requireAdminPermission(req, res, permission)) return;
      if (stepUp && !requireStepUp(req, res)) return;
      try {
        const data = await run(
          req.params.uid,
          req.admin!.uid,
          String((req as { requestId?: string }).requestId ?? ''),
          req.body ?? {},
        );
        res.status(200).json({ data });
      } catch (err) {
        if (err instanceof OperatorError) {
          sendApiError(req, res, err.httpStatus, err.code, err.message);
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
    userAction('users.suspend', (uid, actor, rid, b) =>
      users.suspend(
        uid,
        actor,
        rid,
        String(b.reason ?? ''),
        typeof b.days === 'number' ? b.days : undefined,
      ),
    ),
  );
  router.post(
    '/users/:uid/reactivate',
    adminAuth,
    userAction('users.suspend', (uid, actor, rid) =>
      users.reactivate(uid, actor, rid),
    ),
  );
  router.post(
    '/users/:uid/ban',
    adminAuth,
    userAction('users.ban', (uid, actor, rid, b) =>
      users.ban(uid, actor, rid, String(b.reason ?? '')),
    true),
  );
  router.post(
    '/users/:uid/unban',
    adminAuth,
    userAction('users.ban', (uid, actor, rid) => users.unban(uid, actor, rid)),
  );
  router.post(
    '/users/:uid/deactivate',
    adminAuth,
    userAction('users.deactivate', (uid, actor, rid, b) =>
      users.deactivate(uid, actor, rid, String(b.reason ?? '')),
    true),
  );
  router.post(
    '/users/:uid/reset-access',
    adminAuth,
    userAction('users.write', (uid, actor, rid) =>
      users.resetAccess(uid, actor, rid),
    ),
  );

  /** GET /v1/admin/rides — list + stats (rides.read). */
  router.get('/rides', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    try {
      const result = await rides.list({
        state: typeof req.query.state === 'string' ? req.query.state : undefined,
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
      sendApiError(req, res, 500, 'INTERNAL', 'Failed to list rides.', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  /** GET /v1/admin/rides/:rideId — ride detail (rides.read). */
  router.get('/rides/:rideId', adminAuth, async (req: AdminRequest, res) => {
    if (!requireAdminPermission(req, res, 'rides.read')) return;
    try {
      res.status(200).json({ data: await rides.detail(req.params.rideId) });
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
      res.status(200).json({ data: await finance.overview() });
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
      res.status(200).json({ data: await reports.overview() });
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
