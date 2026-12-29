import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import {
  SERVICE_LISTINGS,
  type ServiceListing,
} from './service_listing_service.js';
import { emitOutboxEvent } from './marketplace_outbox.js';

/**
 * Services inquiries — the customer/provider chat channel. Same thread
 * discipline as rental (one thread per customer+listing, messages in a
 * subcollection, access restricted to the two parties) plus the completion
 * handshake the verified-review system builds on: BOTH parties must confirm
 * completion through the thread before either may review the interaction.
 * Confirmations are server-recorded — clients cannot mint review eligibility.
 */

export const SERVICE_INQUIRIES = 'serviceInquiries';
const PAGE_MAX = 50;
const MAX_MESSAGE_LEN = 2000;

export interface ServiceInquiryThread {
  threadId: string;
  listingId: string;
  listingTitle: string;
  vendorId: string;
  ownerUid: string;
  vendorDisplayName?: string | null;
  guestUid: string;
  guestName: string;
  city: string;
  categoryId: string;
  subcategoryId: string;
  messageCount: number;
  lastMessageAt: string;
  lastMessageBy: string;
  // Completion handshake — iso timestamps of each party's confirmation.
  // completionConfirmedAt is set only when BOTH exist; this is the verified
  // interaction record reviews validate against.
  customerConfirmedAt?: string | null;
  providerConfirmedAt?: string | null;
  completionConfirmedAt?: string | null;
  createdAt: string;
}

export interface ServiceInquiryMessage {
  messageId: string;
  senderUid: string;
  body: string;
  sentAt: string;
}

function err(code: string, status: number, message: string): never {
  throw new RideDomainError(code, status, message);
}

function nowIso(): string {
  return new Date().toISOString();
}

async function vendorDisplayName(
  db: Firestore,
  vendorId: string,
): Promise<string | null> {
  const snap = await db.collection('vendors').doc(vendorId).get();
  if (!snap.exists) return null;
  const name = (snap.data() as { displayName?: string | null }).displayName;
  return typeof name === 'string' && name.trim() !== '' ? name.trim() : null;
}

function messageBody(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    err('VALIDATION_ERROR', 400, 'body is required.');
  }
  const body = raw.trim();
  if (body.length > MAX_MESSAGE_LEN) {
    err('VALIDATION_ERROR', 400, `body must be at most ${MAX_MESSAGE_LEN} characters.`);
  }
  return body;
}

async function guestDisplayName(db: Firestore, uid: string): Promise<string> {
  const snap = await db.collection('users').doc(uid).get();
  const name = snap.data()?.displayName;
  return typeof name === 'string' && name.trim() ? name : 'ORA Customer';
}

async function requireApprovedVendor(
  db: Firestore,
  uid: string,
): Promise<void> {
  const snap = await db.collection('vendors').doc(`${uid}_service`).get();
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No services provider profile exists for this account.');
  }
  if ((snap.data() as { status?: string }).status !== 'approved') {
    err('VENDOR_NOT_APPROVED', 403, 'Only approved services providers can use inquiries.');
  }
}

export function publicServiceThread(t: ServiceInquiryThread) {
  return {
    threadId: t.threadId,
    listingId: t.listingId,
    listingTitle: t.listingTitle,
    vendorId: t.vendorId,
    vendorDisplayName: t.vendorDisplayName ?? null,
    guestUid: t.guestUid,
    guestName: t.guestName,
    city: t.city,
    categoryId: t.categoryId,
    subcategoryId: t.subcategoryId,
    messageCount: t.messageCount,
    lastMessageAt: t.lastMessageAt,
    lastMessageBy: t.lastMessageBy,
    customerConfirmedAt: t.customerConfirmedAt ?? null,
    providerConfirmedAt: t.providerConfirmedAt ?? null,
    completionConfirmedAt: t.completionConfirmedAt ?? null,
    createdAt: t.createdAt,
  };
}

export function publicServiceMessage(m: ServiceInquiryMessage) {
  return {
    messageId: m.messageId,
    senderUid: m.senderUid,
    body: m.body,
    sentAt: m.sentAt,
  };
}

// ── Customer: open a thread (or reuse the existing one) ─────────────────────

export async function createServiceInquiry(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
  correlationId: string,
): Promise<{
  thread: ServiceInquiryThread;
  message: ServiceInquiryMessage;
  created: boolean;
}> {
  const listingId = body.listingId;
  if (typeof listingId !== 'string' || listingId.trim() === '') {
    err('VALIDATION_ERROR', 400, 'listingId is required.');
  }
  const allowed = new Set(['listingId', 'body']);
  const extra = Object.keys(body).filter((k) => !allowed.has(k));
  if (extra.length > 0) {
    err('VALIDATION_ERROR', 400, `Unknown fields: ${extra.join(', ')}.`);
  }
  const text = messageBody(body.body);
  const guestName = await guestDisplayName(db, uid);

  const listingSnap = await db
    .collection(SERVICE_LISTINGS)
    .doc(listingId.trim())
    .get();
  if (!listingSnap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  const listing = listingSnap.data() as ServiceListing;
  if (listing.status !== 'active') {
    err('LISTING_NOT_AVAILABLE', 409, 'This listing is not available.');
  }
  if (listing.ownerUid === uid) {
    err('FORBIDDEN', 403, 'You cannot inquire about your own listing.');
  }
  const vendorName = await vendorDisplayName(db, listing.vendorId);

  return db.runTransaction(async (tx) => {
    const existing = await tx.get(
      db.collection(SERVICE_INQUIRIES).where('guestUid', '==', uid).limit(50),
    );
    const existingThread = existing.docs.find(
      (d) => (d.data() as ServiceInquiryThread).listingId === listing.listingId,
    );
    const at = nowIso();
    const message: ServiceInquiryMessage = {
      messageId: `msg-${randomUUID()}`,
      senderUid: uid,
      body: text,
      sentAt: at,
    };
    if (existingThread) {
      const threadDoc = existingThread;
      const thread = threadDoc.data() as ServiceInquiryThread;
      tx.set(threadDoc.ref.collection('messages').doc(message.messageId), message);
      const next: ServiceInquiryThread = {
        ...thread,
        vendorDisplayName: thread.vendorDisplayName ?? vendorName,
        messageCount: thread.messageCount + 1,
        lastMessageAt: at,
        lastMessageBy: uid,
      };
      tx.set(threadDoc.ref, next);
      emitOutboxEvent(tx, db, {
        eventType: 'inquiry.replied',
        aggregateType: 'service_inquiry',
        aggregateId: thread.threadId,
        aggregateVersion: next.messageCount,
        correlationId,
        actorUid: uid,
      });
      return { thread: next, message, created: false };
    }

    const threadId = `sinq-${randomUUID()}`;
    const thread: ServiceInquiryThread = {
      threadId,
      listingId: listing.listingId,
      listingTitle: listing.title,
      vendorId: listing.vendorId,
      ownerUid: listing.ownerUid,
      vendorDisplayName: vendorName,
      guestUid: uid,
      guestName,
      city: listing.city,
      categoryId: listing.categoryId,
      subcategoryId: listing.subcategoryId,
      messageCount: 1,
      lastMessageAt: at,
      lastMessageBy: uid,
      customerConfirmedAt: null,
      providerConfirmedAt: null,
      completionConfirmedAt: null,
      createdAt: at,
    };
    const ref = db.collection(SERVICE_INQUIRIES).doc(threadId);
    tx.set(ref, thread);
    tx.set(ref.collection('messages').doc(message.messageId), message);
    emitOutboxEvent(tx, db, {
      eventType: 'inquiry.received',
      aggregateType: 'service_inquiry',
      aggregateId: threadId,
      aggregateVersion: 1,
      correlationId,
      actorUid: uid,
      payload: { listingId: listing.listingId },
    });
    return { thread, message, created: true };
  });
}

// ── Thread access ────────────────────────────────────────────────────────────

async function loadThreadForCaller(
  db: Firestore,
  uid: string,
  threadId: string,
): Promise<ServiceInquiryThread> {
  const snap = await db.collection(SERVICE_INQUIRIES).doc(threadId).get();
  if (!snap.exists) err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
  const thread = snap.data() as ServiceInquiryThread;
  if (thread.guestUid !== uid && thread.ownerUid !== uid) {
    err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
  }
  // Backfill for threads written before the name was denormalized.
  if (thread.vendorDisplayName === undefined) {
    thread.vendorDisplayName = await vendorDisplayName(db, thread.vendorId);
  }
  return thread;
}

export async function getServiceInquiry(
  db: Firestore,
  uid: string,
  threadId: string,
  opts: { limit?: number },
): Promise<{
  thread: ServiceInquiryThread;
  messages: ServiceInquiryMessage[];
}> {
  const thread = await loadThreadForCaller(db, uid, threadId);
  if (thread.ownerUid === uid) await requireApprovedVendor(db, uid);
  const snap = await db
    .collection(SERVICE_INQUIRIES)
    .doc(threadId)
    .collection('messages')
    .orderBy('sentAt', 'asc')
    .limit(Math.min(Math.max(opts.limit ?? 100, 1), 200))
    .get();
  return {
    thread,
    messages: snap.docs.map((d) => d.data() as ServiceInquiryMessage),
  };
}

export async function listServiceInquiries(
  db: Firestore,
  uid: string,
  role: 'customer' | 'vendor',
  opts: { limit?: number },
): Promise<ServiceInquiryThread[]> {
  if (role === 'vendor') await requireApprovedVendor(db, uid);
  const field = role === 'vendor' ? 'ownerUid' : 'guestUid';
  const snap = await db
    .collection(SERVICE_INQUIRIES)
    .where(field, '==', uid)
    .limit(PAGE_MAX)
    .get();
  const items = snap.docs.map((d) => d.data() as ServiceInquiryThread);
  const missing = [
    ...new Set(
      items
        .filter((t) => t.vendorDisplayName === undefined)
        .map((t) => t.vendorId),
    ),
  ];
  const names = new Map<string, string | null>();
  await Promise.all(
    missing.map(async (id) => names.set(id, await vendorDisplayName(db, id))),
  );
  for (const t of items) {
    if (t.vendorDisplayName === undefined) {
      t.vendorDisplayName = names.get(t.vendorId) ?? null;
    }
  }
  return items
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
    .slice(0, Math.min(Math.max(opts.limit ?? PAGE_MAX, 1), PAGE_MAX));
}

/** Either party may reply; the outbox actor drives recipient resolution. */
export async function replyToServiceInquiry(
  db: Firestore,
  uid: string,
  threadId: string,
  bodyRaw: unknown,
  correlationId: string,
): Promise<{ thread: ServiceInquiryThread; message: ServiceInquiryMessage }> {
  const text = messageBody(bodyRaw);
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_INQUIRIES).doc(threadId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    const thread = snap.data() as ServiceInquiryThread;
    if (thread.guestUid !== uid && thread.ownerUid !== uid) {
      err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    }
    if (thread.ownerUid === uid) {
      const vendorSnap = await tx.get(
        db.collection('vendors').doc(`${uid}_service`),
      );
      if (
        !vendorSnap.exists ||
        (vendorSnap.data() as { status?: string }).status !== 'approved'
      ) {
        err('VENDOR_NOT_APPROVED', 403, 'Only approved services providers can reply.');
      }
    }
    const at = nowIso();
    const message: ServiceInquiryMessage = {
      messageId: `msg-${randomUUID()}`,
      senderUid: uid,
      body: text,
      sentAt: at,
    };
    const next: ServiceInquiryThread = {
      ...thread,
      messageCount: thread.messageCount + 1,
      lastMessageAt: at,
      lastMessageBy: uid,
    };
    tx.set(ref.collection('messages').doc(message.messageId), message);
    tx.set(ref, next);
    emitOutboxEvent(tx, db, {
      eventType: 'inquiry.replied',
      aggregateType: 'service_inquiry',
      aggregateId: threadId,
      aggregateVersion: next.messageCount,
      correlationId,
      actorUid: uid,
    });
    return { thread: next, message };
  });
}

/**
 * Completion handshake — the verified-interaction record behind review
 * eligibility. Each party confirms independently; when both confirmations
 * exist the thread gains `completionConfirmedAt` atomically. Confirmations
 * are idempotent per party (re-confirming changes nothing) and can never be
 * unconfirmed client-side — the record is evidence, not a toggle.
 *
 * A thread must have at least one message from EACH party before completion
 * can be confirmed — a one-sided monologue is not an interaction.
 */
export async function confirmServiceCompletion(
  db: Firestore,
  uid: string,
  threadId: string,
  correlationId: string,
): Promise<ServiceInquiryThread> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_INQUIRIES).doc(threadId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    const thread = snap.data() as ServiceInquiryThread;
    const isCustomer = thread.guestUid === uid;
    const isProvider = thread.ownerUid === uid;
    if (!isCustomer && !isProvider) {
      err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    }

    // Both parties must have actually conversed — verify participation from
    // the message record, not the client's say-so.
    const msgs = await tx.get(
      ref.collection('messages').orderBy('sentAt', 'asc').limit(200),
    );
    const senders = new Set(
      msgs.docs.map((d) => (d.data() as ServiceInquiryMessage).senderUid),
    );
    if (!senders.has(thread.guestUid) || !senders.has(thread.ownerUid)) {
      err(
        'INTERACTION_INCOMPLETE',
        409,
        'Both parties must exchange messages before completion can be confirmed.',
      );
    }

    const at = nowIso();
    const customerAt = isCustomer
      ? thread.customerConfirmedAt ?? at
      : thread.customerConfirmedAt ?? null;
    const providerAt = isProvider
      ? thread.providerConfirmedAt ?? at
      : thread.providerConfirmedAt ?? null;
    const completedAt =
      thread.completionConfirmedAt ??
      (customerAt != null && providerAt != null ? at : null);

    const next: ServiceInquiryThread = {
      ...thread,
      customerConfirmedAt: customerAt,
      providerConfirmedAt: providerAt,
      completionConfirmedAt: completedAt,
    };
    tx.set(ref, next);
    if (completedAt != null && thread.completionConfirmedAt == null) {
      emitOutboxEvent(tx, db, {
        eventType: 'service.completion_confirmed',
        aggregateType: 'service_inquiry',
        aggregateId: threadId,
        aggregateVersion: thread.messageCount,
        correlationId,
        actorUid: uid,
        payload: { listingId: thread.listingId, vendorId: thread.vendorId },
      });
    }
    return next;
  });
}
