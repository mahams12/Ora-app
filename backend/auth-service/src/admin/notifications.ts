import type { Firestore } from 'firebase-admin/firestore';
import { logSafe } from '../http/errors';

export const ADMIN_NOTIFICATIONS = 'adminNotifications';

export type AdminNotificationType =
  | 'rental_listing_published'
  | 'rental_edit_pending'
  | 'provider_registration_submitted'
  | 'service_category_access_requested'
  | 'service_listing_published'
  | 'service_edit_pending';

export interface AdminNotification {
  type: AdminNotificationType;
  module: 'rental' | 'services';
  targetId: string;
  title: string;
  createdAt: string;
  read: boolean;
}

/**
 * Fire-and-forget ops feed: a listing publish, a pending edit or a
 * registration the admin team must see. Writes never block the mutation
 * they describe — a lost notification must not roll back a publish.
 */
export async function writeAdminNotification(
  db: Firestore,
  entry: Omit<AdminNotification, 'createdAt' | 'read'>,
): Promise<void> {
  try {
    await db.collection(ADMIN_NOTIFICATIONS).add({
      ...entry,
      createdAt: new Date().toISOString(),
      read: false,
    });
  } catch (err) {
    logSafe('admin_notification_write_failed', {
      type: entry.type,
      targetId: entry.targetId,
      errorType: err instanceof Error ? err.name : 'unknown',
    });
  }
}

export async function listAdminNotifications(
  db: Firestore,
  opts: { limit?: number; unreadOnly?: boolean },
): Promise<{
  items: Array<AdminNotification & { id: string }>;
  unreadCount: number;
}> {
  const snap = await db
    .collection(ADMIN_NOTIFICATIONS)
    .orderBy('createdAt', 'desc')
    .limit(200)
    .get();
  let items = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as AdminNotification),
  }));
  const unreadCount = items.filter((n) => !n.read).length;
  if (opts.unreadOnly) items = items.filter((n) => !n.read);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  return { items: items.slice(0, limit), unreadCount };
}

export async function markNotificationsRead(
  db: Firestore,
  ids: string[] | 'all',
): Promise<void> {
  const snap = await db
    .collection(ADMIN_NOTIFICATIONS)
    .where('read', '==', false)
    .limit(500)
    .get();
  const batch = db.batch();
  let count = 0;
  for (const doc of snap.docs) {
    if (ids !== 'all' && !ids.includes(doc.id)) continue;
    batch.update(doc.ref, { read: true });
    count += 1;
  }
  if (count > 0) await batch.commit();
}
