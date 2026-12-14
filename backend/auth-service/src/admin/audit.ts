import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { Request } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { getRequestId } from '../http/request_id';
import { logSafe } from '../http/errors';
import type { AdminOperator } from './types';

export const ADMIN_AUDIT_LOGS_COLLECTION = 'adminAuditLogs';

export interface AuditEntry {
  action: string; // '<domain>.<verb>' e.g. 'operator.create'
  targetType:
    | 'user'
    | 'driver'
    | 'ride'
    | 'vendor'
    | 'rental_listing' | 'service_listing' | 'service_category_request'
    | 'rental_booking'
    | 'category'
    | 'dispute'
    | 'config'
    | 'operator'
    | 'note'
    | 'announcement';
  targetId: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  reason?: string;
}

function ipHash(req: Request): string | null {
  const ip = req.ip ?? req.socket?.remoteAddress;
  if (!ip) return null;
  return createHash('sha256').update(ip).digest('hex').slice(0, 16);
}

/**
 * Append-only admin action log (data model §1.2). Write-only from backend —
 * no update/delete paths; firestore.rules deny clients. Failures are logged
 * but never block the mutation they describe.
 */
export async function writeAuditLog(
  db: Firestore,
  req: Request,
  admin: AdminOperator,
  entry: AuditEntry,
): Promise<void> {
  try {
    await db.collection(ADMIN_AUDIT_LOGS_COLLECTION).add({
      adminUid: admin.uid,
      adminRole: admin.role,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      ...(entry.previousState ? { previousState: entry.previousState } : {}),
      ...(entry.newState ? { newState: entry.newState } : {}),
      ...(entry.reason ? { reason: entry.reason.slice(0, 500) } : {}),
      requestId: getRequestId(req),
      ipHash: ipHash(req),
      userAgent: (req.header('user-agent') ?? '').slice(0, 200) || null,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    logSafe('admin_audit_write_failed', {
      action: entry.action,
      message: err instanceof Error ? err.message : String(err),
    });
  }
}
