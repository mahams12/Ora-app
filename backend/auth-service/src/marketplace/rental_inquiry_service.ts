import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import { LISTINGS, type RentalListing } from './rental_listing_service.js';
import { emitOutboxEvent } from './marketplace_outbox.js';

/**
 * STEP 6 — lightweight `marketplaceInquiries` threads.
 *
 * One thread per (guest, listing); messages live in a `messages`
 * subcollection. Access is restricted to the guest and the vendor owner —
 * never the whole vendor account, never other threads. Vendor-side access
 * additionally requires an approved vendors/{uid}_rental profile (a
 * suspended vendor loses the inbox like every other vendor surface).
 */

const INQUIRIES = 'marketplaceInquiries';
const PAGE_MAX = 50;
const MAX_MESSAGE_LEN = 2000;

export interface InquiryThread {
  threadId: string;
  listingId: string;
  listingTitle: string;
  vendorId: string;
  ownerUid: string;
  guestUid: string;
  guestName: string;
  city: string;
  propertyType: string;
  messageCount: number;
  lastMessageAt: string;
  lastMessageBy: string;
  createdAt: string;
}

export interface InquiryMessage {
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
  return typeof name === 'string' && name.trim() ? name : 'ORA Guest';
}

async function requireApprovedVendor(
  db: Firestore,
  uid: string,
): Promise<void> {
  const snap = await db.collection('vendors').doc(`${uid}_rental`).get();
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No rental vendor profile exists for this account.');
  }
  if ((snap.data() as { status?: string }).status !== 'approved') {
    err('VENDOR_NOT_APPROVED', 403, 'Only approved rental vendors can use inquiries.');
  }
}

export function publicThread(t: InquiryThread) {
  return {
    threadId: t.threadId,
    listingId: t.listingId,
    listingTitle: t.listingTitle,
    vendorId: t.vendorId,
    guestUid: t.guestUid,
    guestName: t.guestName,
    city: t.city,
    propertyType: t.propertyType,
    messageCount: t.messageCount,
    lastMessageAt: t.lastMessageAt,
    lastMessageBy: t.lastMessageBy,
    createdAt: t.createdAt,
  };
}

export function publicMessage(m: InquiryMessage) {
  return {
    messageId: m.messageId,
    senderUid: m.senderUid,
    body: m.body,
    sentAt: m.sentAt,
  };
}

// ── Customer: open a thread (or reuse the existing one) ─────────────────────

export async function createInquiry(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
  correlationId: string,
): Promise<{ thread: InquiryThread; message: InquiryMessage; created: boolean }> {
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

  const listingSnap = await db.collection(LISTINGS).doc(listingId.trim()).get();
  if (!listingSnap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  const listing = listingSnap.data() as RentalListing;
  if (listing.status !== 'active') {
    err('LISTING_NOT_AVAILABLE', 409, 'This listing is not available.');
  }
  if (listing.ownerUid === uid) {
    err('FORBIDDEN', 403, 'You cannot inquire about your own listing.');
  }

  return db.runTransaction(async (tx) => {
    // One thread per (guest, listing) — reuse if it already exists.
    // Single-field query + in-memory listing match keeps this index-free.
    const existing = await tx.get(
      db.collection(INQUIRIES).where('guestUid', '==', uid).limit(50),
    );
    const existingThread = existing.docs.find(
      (d) => (d.data() as InquiryThread).listingId === listing.listingId,
    );
    const at = nowIso();
    const message: InquiryMessage = {
      messageId: `msg-${randomUUID()}`,
      senderUid: uid,
      body: text,
      sentAt: at,
    };
    if (existingThread) {
      const threadDoc = existingThread;
      const thread = threadDoc.data() as InquiryThread;
      tx.set(threadDoc.ref.collection('messages').doc(message.messageId), message);
      const next: InquiryThread = {
        ...thread,
        messageCount: thread.messageCount + 1,
        lastMessageAt: at,
        lastMessageBy: uid,
      };
      tx.set(threadDoc.ref, next);
      emitOutboxEvent(tx, db, {
        eventType: 'inquiry.replied',
        aggregateType: 'rental_inquiry',
        aggregateId: thread.threadId,
        aggregateVersion: next.messageCount,
        correlationId,
        actorUid: uid,
      });
      return { thread: next, message, created: false };
    }

    const threadId = `inq-${randomUUID()}`;
    const thread: InquiryThread = {
      threadId,
      listingId: listing.listingId,
      listingTitle: listing.title,
      vendorId: listing.vendorId,
      ownerUid: listing.ownerUid,
      guestUid: uid,
      guestName,
      city: listing.city,
      propertyType: listing.propertyType,
      messageCount: 1,
      lastMessageAt: at,
      lastMessageBy: uid,
      createdAt: at,
    };
    const ref = db.collection(INQUIRIES).doc(threadId);
    tx.set(ref, thread);
    tx.set(ref.collection('messages').doc(message.messageId), message);
    emitOutboxEvent(tx, db, {
      eventType: 'inquiry.received',
      aggregateType: 'rental_inquiry',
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
): Promise<InquiryThread> {
  const snap = await db.collection(INQUIRIES).doc(threadId).get();
  if (!snap.exists) err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
  const thread = snap.data() as InquiryThread;
  if (thread.guestUid !== uid && thread.ownerUid !== uid) {
    err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
  }
  return thread;
}

export async function getInquiry(
  db: Firestore,
  uid: string,
  threadId: string,
  opts: { limit?: number },
): Promise<{ thread: InquiryThread; messages: InquiryMessage[] }> {
  const thread = await loadThreadForCaller(db, uid, threadId);
  if (thread.ownerUid === uid) await requireApprovedVendor(db, uid);
  const snap = await db
    .collection(INQUIRIES)
    .doc(threadId)
    .collection('messages')
    .orderBy('sentAt', 'asc')
    .limit(Math.min(Math.max(opts.limit ?? 100, 1), 200))
    .get();
  return {
    thread,
    messages: snap.docs.map((d) => d.data() as InquiryMessage),
  };
}

export async function listInquiries(
  db: Firestore,
  uid: string,
  role: 'customer' | 'vendor',
  opts: { limit?: number },
): Promise<InquiryThread[]> {
  if (role === 'vendor') await requireApprovedVendor(db, uid);
  const field = role === 'vendor' ? 'ownerUid' : 'guestUid';
  // ==+orderBy would need a composite index — sort in memory instead.
  const snap = await db
    .collection(INQUIRIES)
    .where(field, '==', uid)
    .limit(PAGE_MAX)
    .get();
  return snap.docs
    .map((d) => d.data() as InquiryThread)
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
    .slice(0, Math.min(Math.max(opts.limit ?? PAGE_MAX, 1), PAGE_MAX));
}

/** Either party may reply; the outbox actor drives recipient resolution. */
export async function replyToInquiry(
  db: Firestore,
  uid: string,
  threadId: string,
  bodyRaw: unknown,
  correlationId: string,
): Promise<{ thread: InquiryThread; message: InquiryMessage }> {
  const text = messageBody(bodyRaw);
  return db.runTransaction(async (tx) => {
    const ref = db.collection(INQUIRIES).doc(threadId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    const thread = snap.data() as InquiryThread;
    if (thread.guestUid !== uid && thread.ownerUid !== uid) {
      err('INQUIRY_NOT_FOUND', 404, 'Inquiry not found.');
    }
    if (thread.ownerUid === uid) {
      // Vendor must still be approved to respond.
      const vendorSnap = await tx.get(
        db.collection('vendors').doc(`${uid}_rental`),
      );
      if (
        !vendorSnap.exists ||
        (vendorSnap.data() as { status?: string }).status !== 'approved'
      ) {
        err('VENDOR_NOT_APPROVED', 403, 'Only approved rental vendors can reply.');
      }
    }
    const at = nowIso();
    const message: InquiryMessage = {
      messageId: `msg-${randomUUID()}`,
      senderUid: uid,
      body: text,
      sentAt: at,
    };
    const next: InquiryThread = {
      ...thread,
      messageCount: thread.messageCount + 1,
      lastMessageAt: at,
      lastMessageBy: uid,
    };
    tx.set(ref.collection('messages').doc(message.messageId), message);
    tx.set(ref, next);
    emitOutboxEvent(tx, db, {
      eventType: 'inquiry.replied',
      aggregateType: 'rental_inquiry',
      aggregateId: threadId,
      aggregateVersion: next.messageCount,
      correlationId,
      actorUid: uid,
    });
    return { thread: next, message };
  });
}
