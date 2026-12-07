import type { Request } from 'express';
import type { AuthenticatedCaller } from '../types';

export const ADMIN_OPERATORS_COLLECTION = 'adminOperators';

export const ADMIN_ROLES = [
  'super_admin',
  'ops_admin',
  'verification_admin',
  'support_admin',
  'finance_admin',
  'analyst',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export type AdminOperatorStatus = 'active' | 'suspended' | 'disabled';

/**
 * adminOperators/{uid} — admin identity is independent of users/{uid}.role
 * (ORA_ADMIN_DATA_MODEL.md §1.1). The grant list on the doc IS the effective
 * permission set; roles only supply defaults at grant time.
 */
export interface AdminOperator {
  uid: string;
  role: AdminRole;
  permissions: string[];
  status: AdminOperatorStatus;
  displayName: string | null;
  email: string | null;
}

export type AdminRequest = Request & {
  admin?: AdminOperator;
  caller?: AuthenticatedCaller;
};

/** Role default grants — mirrors ORA_ADMIN_RBAC_PERMISSION_MATRIX.md exactly. */
export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, readonly string[]> = {
  super_admin: [
    'admin.access',
    'operators.read',
    'operators.write',
    'audit.read',
    'users.read',
    'users.read_pii',
    'users.write',
    'users.suspend',
    'users.ban',
    'users.deactivate',
    'drivers.read',
    'drivers.review.read',
    'drivers.review.pii',
    'drivers.approve',
    'drivers.reject',
    'drivers.review',
    'drivers.suspend',
    'drivers.write',
    'rides.read',
    'rides.read_pii',
    'rides.cancel',
    'disputes.read',
    'disputes.write',
    'vendors.read',
    'vendors.review.read',
    'vendors.review.pii',
    'vendors.approve',
    'vendors.reject',
    'vendors.review',
    'vendors.suspend',
    'vendors.write',
    'reports.read',
    'reports.write',
    'moderation.write',
    'config.read',
    'config.write',
    'finance.read',
    'finance.write',
    'notifications.read',
    'notifications.write',
    'dashboard.read',
    'dashboard.read_financial',
  ],
  ops_admin: [
    'admin.access',
    'audit.read',
    'users.read',
    'users.write',
    'users.suspend',
    'users.deactivate',
    'drivers.read',
    'drivers.review.read',
    'drivers.suspend',
    'drivers.write',
    'rides.read',
    'rides.cancel',
    'disputes.read',
    'disputes.write',
    'vendors.read',
    'vendors.suspend',
    'vendors.write',
    'reports.read',
    'reports.write',
    'moderation.write',
    'config.write',
    'finance.write',
    'notifications.read',
    'notifications.write',
    'dashboard.read',
  ],
  verification_admin: [
    'admin.access',
    'users.read',
    'drivers.read',
    'drivers.review.read',
    'drivers.review.pii',
    'drivers.approve',
    'drivers.reject',
    'drivers.review',
    'drivers.write',
    'vendors.read',
    'vendors.review.read',
    'vendors.review.pii',
    'vendors.approve',
    'vendors.reject',
    'vendors.review',
    'dashboard.read',
  ],
  support_admin: [
    'admin.access',
    'audit.read',
    'users.read',
    'users.write',
    'drivers.read',
    'rides.read',
    'disputes.read',
    'disputes.write',
    'vendors.read',
    'dashboard.read',
  ],
  finance_admin: [
    'admin.access',
    'config.read',
    'finance.read',
    'finance.write',
    'dashboard.read',
    'dashboard.read_financial',
  ],
  analyst: [
    'admin.access',
    'users.read',
    'drivers.read',
    'rides.read',
    'vendors.read',
    'config.read',
    'dashboard.read',
  ],
};
