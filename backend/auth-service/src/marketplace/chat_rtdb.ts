import type { Database } from 'firebase-admin/database';
import { isRtdbConfigured } from '../rtdb/client';
import { logSafe } from '../http/errors';

/**
 * Chat RTDB projection — mirrors each inquiry message into the Realtime
 * Database so the app receives it sub-second instead of polling Firestore.
 *
 * Layout (idempotent by messageId):
 *   chatMessages/{threadId}/{messageId}      → { senderUid, body, sentAt }
 *   chatInbox/{guestUid}/{threadId}          → inbox nudge (title, by, at, kind)
 *   chatInbox/{ownerUid}/{threadId}          → inbox nudge (title, by, at, kind)
 *   chatAccess/{threadId}/{participantUid}   → true (mirrors rideAccess —
 *   RTDB rules gate client reads on it)
 *
 * The Firestore inquiry docs remain the source of truth; this is a
 * best-effort fan-out — a failure here must never fail the request.
 */

export interface ChatThreadLite {
  threadId: string;
  guestUid: string;
  ownerUid: string;
  listingTitle: string;
}

export interface ChatMessageLite {
  messageId: string;
  senderUid: string;
  body: string;
  sentAt: string;
}

let _db: Database | null | undefined;

/** Test-only seam — lets unit tests inject a fake Database (or reset the
 * lazy cache with `undefined`). Never called in production paths. */
export function __setChatRtdbForTest(db: Database | null | undefined): void {
  _db = db;
}

function rtdb(): Database | null {
  if (_db !== undefined) return _db;
  if (!isRtdbConfigured()) {
    _db = null;
    return _db;
  }
  try {
    // Lazy require mirrors rtdb/client.ts — keeps unit tests without a
    // databaseURL free of getDatabase side effects.
    const { getDatabase } =
      require('firebase-admin/database') as typeof import('firebase-admin/database');
    _db = getDatabase();
  } catch {
    _db = null;
  }
  return _db;
}

/**
 * Grant both participants client-read access to the thread's RTDB nodes.
 * Called on thread GET so pre-projection threads (created before the mirror
 * existed) unlock live listening on first open too — idempotent, best-effort.
 */
export async function projectChatAccessToRtdb(
  thread: ChatThreadLite,
): Promise<void> {
  const db = rtdb();
  if (!db) return;
  try {
    await db.ref(`chatAccess/${thread.threadId}`).update({
      [thread.guestUid]: true,
      [thread.ownerUid]: true,
    });
  } catch (err) {
    logSafe('CHAT_RTDB_ACCESS_FAILED', {
      threadId: thread.threadId,
      errorType: err instanceof Error ? err.name : 'unknown',
    });
  }
}

export async function projectInquiryMessageToRtdb(
  thread: ChatThreadLite,
  message: ChatMessageLite,
  kind: 'rental' | 'service',
): Promise<void> {
  const db = rtdb();
  if (!db) return;
  try {
    const recipientUid =
      message.senderUid === thread.guestUid ? thread.ownerUid : thread.guestUid;
    const updates: Record<string, unknown> = {
      [`chatMessages/${thread.threadId}/${message.messageId}`]: {
        senderUid: message.senderUid,
        body: message.body,
        sentAt: message.sentAt,
      },
      // Inbox nudge for the recipient — the app watches this path to badge
      // the inbox and raise a local notification even when FCM is absent.
      [`chatInbox/${recipientUid}/${thread.threadId}`]: {
        title: thread.listingTitle,
        kind,
        lastMessageBy: message.senderUid,
        lastMessageAt: message.sentAt,
        otherUid: message.senderUid,
        preview: message.body.slice(0, 120),
      },
      // Participant read grants — RTDB rules gate chatMessages/chatInbox on
      // these, same model as rideAccess for trip tracking.
      [`chatAccess/${thread.threadId}/${thread.guestUid}`]: true,
      [`chatAccess/${thread.threadId}/${thread.ownerUid}`]: true,
    };
    await db.ref().update(updates);
  } catch (err) {
    logSafe('CHAT_RTDB_PROJECT_FAILED', {
      threadId: thread.threadId,
      messageId: message.messageId,
      errorType: err instanceof Error ? err.name : 'unknown',
    });
  }
}
