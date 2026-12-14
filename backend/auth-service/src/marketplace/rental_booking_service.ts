import { randomUUID } from 'node:crypto';
import type {
  Firestore,
  Transaction,
} from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import { LISTINGS, type RentalListing } from './rental_listing_service.js';
import { emitOutboxEvent } from './marketplace_outbox.js';

/**
 * STEP 6 — rental booking lifecycle + transactional night locks.
 *
 * `rentalBookings/{id}` carries the request → vendor accept → vendor
 * confirm → completed lifecycle; `rentalNightLocks/{listingId}_{yyyymmdd}`
 * are deterministic per-night docs created atomically inside the confirm
 * transaction, so two overlapping confirmations can never both commit.
 *
 * Locks exist only on `confirmed` bookings — abandoned `requested` /
 * `accepted` requests (expiresAt = createdAt + 72h) never block
 * availability. Cancel/complete releases the booking's own locks in the
 * same transaction as the status change.
 */

export const BOOKINGS = 'rentalBookings';
export const NIGHT_LOCKS = 'rentalNightLocks';

const PAGE_MAX = 50;
const MAX_STAY_NIGHTS = 365;
const REQUEST_TTL_MS = 72 * 60 * 60 * 1000;
const MAX_GUESTS = 200;

export type RentalBookingStatus =
  | 'requested'
  | 'accepted'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'completed';

export const ACTIVE_BOOKING_STATUSES: readonly RentalBookingStatus[] = [
  'requested',
  'accepted',
  'confirmed',
];

export interface RentalBooking {
  bookingId: string;
  listingId: string;
  listingTitle: string;
  vendorId: string;
  ownerUid: string;
  guestUid: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  guestNote: string | null;
  priceSnapshot: {
    priceMinor: number;
    priceUnit: string;
    currency: string;
    units: number;
    totalMinor: number;
  };
  city: string;
  propertyType: string;
  status: RentalBookingStatus;
  statusHistory: { status: string; at: string; by: string; note?: string }[];
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

function err(code: string, status: number, message: string): never {
  throw new RideDomainError(code, status, message);
}

function nowIso(): string {
  return new Date().toISOString();
}

// ── Dates & pricing ─────────────────────────────────────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseStayDate(raw: unknown, field: string): Date {
  if (typeof raw !== 'string' || !DATE_RE.test(raw)) {
    err('VALIDATION_ERROR', 400, `${field} must be a YYYY-MM-DD date.`);
  }
  const d = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw) {
    err('VALIDATION_ERROR', 400, `${field} is not a valid calendar date.`);
  }
  return d;
}

function todayUtc(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

function yyyymmdd(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

/** Every occupied night: checkIn inclusive, checkOut exclusive. */
export function stayNights(checkIn: Date, checkOut: Date): string[] {
  const nights: string[] = [];
  for (
    let d = new Date(checkIn);
    d.getTime() < checkOut.getTime();
    d = new Date(d.getTime() + 24 * 60 * 60 * 1000)
  ) {
    nights.push(yyyymmdd(d));
  }
  return nights;
}

function lockId(listingId: string, night: string): string {
  return `${listingId}_${night}`;
}

/** Whole-unit count billed at the listing's priceUnit. */
function billableUnits(nights: number, priceUnit: string): number {
  if (priceUnit === 'month') return Math.max(1, Math.ceil(nights / 30));
  return nights;
}

// ── Validation ──────────────────────────────────────────────────────────────

interface StayInput {
  checkIn: string;
  checkOut: string;
  guests: number;
  note: string | null;
}

function validateStayRequest(
  body: Record<string, unknown>,
  listing: RentalListing,
  now: Date,
): StayInput {
  const allowed = new Set(['listingId', 'checkIn', 'checkOut', 'guests', 'note']);
  const extra = Object.keys(body).filter((k) => !allowed.has(k));
  if (extra.length > 0) {
    err('VALIDATION_ERROR', 400, `Unknown fields: ${extra.join(', ')}.`);
  }
  const inStr = body.checkIn;
  const outStr = body.checkOut;
  const checkIn = parseStayDate(inStr, 'checkIn');
  const checkOut = parseStayDate(outStr, 'checkOut');
  if (checkOut.getTime() <= checkIn.getTime()) {
    err('VALIDATION_ERROR', 400, 'checkOut must be after checkIn.');
  }
  const nights = Math.round(
    (checkOut.getTime() - checkIn.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (nights > MAX_STAY_NIGHTS) {
    err(
      'VALIDATION_ERROR',
      400,
      `Stays are limited to ${MAX_STAY_NIGHTS} nights.`,
    );
  }
  if (checkIn.getTime() < todayUtc(now).getTime()) {
    err('VALIDATION_ERROR', 400, 'checkIn cannot be in the past.');
  }
  const guestsRaw = body.guests;
  if (typeof guestsRaw !== 'number' || !Number.isInteger(guestsRaw)) {
    err('VALIDATION_ERROR', 400, 'guests must be an integer.');
  }
  const guests = guestsRaw as number;
  if (guests < 1 || guests > MAX_GUESTS) {
    err('VALIDATION_ERROR', 400, `guests must be between 1 and ${MAX_GUESTS}.`);
  }
  if (listing.maxGuests != null && guests > listing.maxGuests) {
    err(
      'VALIDATION_ERROR',
      400,
      `This listing allows at most ${listing.maxGuests} guests.`,
    );
  }
  let note: string | null = null;
  if (body.note != null) {
    if (typeof body.note !== 'string') {
      err('VALIDATION_ERROR', 400, 'note must be a string.');
    }
    note = body.note.trim().slice(0, 500) || null;
  }
  return {
    checkIn: inStr as string,
    checkOut: outStr as string,
    guests,
    note,
  };
}

// ── Serialization ───────────────────────────────────────────────────────────

export function publicBooking(b: RentalBooking) {
  return {
    bookingId: b.bookingId,
    listingId: b.listingId,
    listingTitle: b.listingTitle,
    vendorId: b.vendorId,
    guestUid: b.guestUid,
    guestName: b.guestName,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    guests: b.guests,
    guestNote: b.guestNote,
    priceSnapshot: b.priceSnapshot,
    city: b.city,
    propertyType: b.propertyType,
    status: b.status,
    statusHistory: b.statusHistory,
    expiresAt: b.expiresAt,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    version: b.version,
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

async function guestDisplayName(db: Firestore, uid: string): Promise<string> {
  const snap = await db.collection('users').doc(uid).get();
  const name = snap.data()?.displayName;
  return typeof name === 'string' && name.trim() ? name : 'ORA Guest';
}

function assertRequestFresh(b: RentalBooking, now: Date): void {
  if (
    (b.status === 'requested' || b.status === 'accepted') &&
    Date.parse(b.expiresAt) <= now.getTime()
  ) {
    err(
      'REQUEST_EXPIRED',
      409,
      'This booking request has expired — ask the guest to send a new one.',
    );
  }
}

async function requireApprovedVendorForBooking(
  tx: Transaction,
  db: Firestore,
  uid: string,
): Promise<void> {
  const snap = await tx.get(db.collection('vendors').doc(`${uid}_rental`));
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No rental vendor profile exists for this account.');
  }
  if ((snap.data() as { status?: string }).status !== 'approved') {
    err('VENDOR_NOT_APPROVED', 403, 'Only approved rental vendors can manage bookings.');
  }
}

// ── Customer: create a booking request ──────────────────────────────────────

export async function createBooking(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
  correlationId: string,
  now: Date,
): Promise<RentalBooking> {
  const listingId = body.listingId;
  if (typeof listingId !== 'string' || listingId.trim() === '') {
    err('VALIDATION_ERROR', 400, 'listingId is required.');
  }
  const guestName = await guestDisplayName(db, uid);
  return db.runTransaction(async (tx) => {
    const listingRef = db.collection(LISTINGS).doc(listingId.trim());
    const listingSnap = await tx.get(listingRef);
    if (!listingSnap.exists) {
      err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    }
    const listing = listingSnap.data() as RentalListing;
    if (listing.status !== 'active') {
      err('LISTING_NOT_AVAILABLE', 409, 'This listing is not available to book.');
    }
    if (listing.ownerUid === uid) {
      err('FORBIDDEN', 403, 'You cannot book your own listing.');
    }
    const stay = validateStayRequest(body, listing, now);
    const nights = stayNights(
      parseStayDate(stay.checkIn, 'checkIn'),
      parseStayDate(stay.checkOut, 'checkOut'),
    );

    // One active booking per (guest, listing) — duplicates are 409.
    // Single-field query + in-memory filters keep this index-free.
    const existing = await tx.get(
      db.collection(BOOKINGS).where('guestUid', '==', uid).limit(50),
    );
    const dup = existing.docs.some((d) => {
      const b = d.data() as RentalBooking;
      return (
        b.listingId === listing.listingId &&
        ACTIVE_BOOKING_STATUSES.includes(b.status)
      );
    });
    if (dup) {
      err(
        'BOOKING_ALREADY_ACTIVE',
        409,
        'You already have an active booking on this listing.',
      );
    }

    const units = billableUnits(nights.length, listing.priceUnit);
    const id = `rbk-${randomUUID()}`;
    const at = nowIso();
    const booking: RentalBooking & { idempotencyKey: string } = {
      bookingId: id,
      listingId: listing.listingId,
      listingTitle: listing.title,
      vendorId: listing.vendorId,
      ownerUid: listing.ownerUid,
      guestUid: uid,
      guestName,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      nights: nights.length,
      guests: stay.guests,
      guestNote: stay.note,
      priceSnapshot: {
        priceMinor: listing.priceMinor,
        priceUnit: listing.priceUnit,
        currency: listing.currency,
        units,
        totalMinor: units * listing.priceMinor,
      },
      city: listing.city,
      propertyType: listing.propertyType,
      status: 'requested',
      statusHistory: [{ status: 'requested', at, by: uid }],
      expiresAt: new Date(now.getTime() + REQUEST_TTL_MS).toISOString(),
      createdAt: at,
      updatedAt: at,
      version: 1,
      idempotencyKey: correlationId,
    };
    tx.set(db.collection(BOOKINGS).doc(id), booking as unknown as Record<string, unknown>);
    emitOutboxEvent(tx, db, {
      eventType: 'booking.requested',
      aggregateType: 'rental_booking',
      aggregateId: id,
      aggregateVersion: 1,
      correlationId,
      actorUid: uid,
      payload: { listingId: listing.listingId },
    });
    return booking;
  });
}

// ── Transitions ─────────────────────────────────────────────────────────────

export type VendorBookingAction =
  | 'accept'
  | 'decline'
  | 'confirm'
  | 'cancel'
  | 'complete';

const VENDOR_TRANSITIONS: Record<
  VendorBookingAction,
  { from: readonly RentalBookingStatus[]; to: RentalBookingStatus }
> = {
  accept: { from: ['requested'], to: 'accepted' },
  decline: { from: ['requested', 'accepted'], to: 'declined' },
  confirm: { from: ['accepted'], to: 'confirmed' },
  cancel: { from: ['requested', 'accepted', 'confirmed'], to: 'cancelled' },
  complete: { from: ['confirmed'], to: 'completed' },
};

async function releaseLocksInsideTx(
  tx: Transaction,
  db: Firestore,
  booking: RentalBooking,
): Promise<void> {
  const nights = stayNights(
    parseStayDate(booking.checkIn, 'checkIn'),
    parseStayDate(booking.checkOut, 'checkOut'),
  );
  const refs = nights.map((n) =>
    db.collection(NIGHT_LOCKS).doc(lockId(booking.listingId, n)),
  );
  const snaps = await Promise.all(refs.map((r) => tx.get(r)));
  for (let i = 0; i < snaps.length; i++) {
    const snap = snaps[i]!;
    if (snap.exists && snap.data()?.bookingId === booking.bookingId) {
      tx.delete(refs[i]!);
    }
  }
}

function transitionNote(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.trim().length > 0
    ? raw.trim().slice(0, 500)
    : undefined;
}

/**
 * Vendor-side transition. `confirm` creates every night lock atomically —
 * a conflicting lock anywhere in the stay fails the whole transaction,
 * leaving no partial locks. Exactly one of two overlapping confirms can
 * commit.
 */
export async function vendorTransition(
  db: Firestore,
  uid: string,
  bookingId: string,
  action: VendorBookingAction,
  noteRaw: unknown,
  expectedVersion: number | null,
  correlationId: string,
  now: Date,
): Promise<RentalBooking> {
  const rule = VENDOR_TRANSITIONS[action];
  if (!rule) {
    err('VALIDATION_ERROR', 400, 'Unknown action.');
  }
  const ref = db.collection(BOOKINGS).doc(bookingId);
  return db.runTransaction(async (tx) => {
    // Read phase — booking, vendor approval, and (for confirm) every lock.
    const snap = await tx.get(ref);
    if (!snap.exists) err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
    const booking = snap.data() as RentalBooking;
    if (booking.ownerUid !== uid) {
      err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
    }
    await requireApprovedVendorForBooking(tx, db, uid);
    if (expectedVersion != null && expectedVersion !== booking.version) {
      err('STALE_BOOKING_VERSION', 409, 'Booking changed; refresh and retry.');
    }
    if (!rule.from.includes(booking.status)) {
      err(
        'INVALID_STATUS_TRANSITION',
        409,
        `Cannot ${action} a booking in status '${booking.status}'.`,
      );
    }
    if (rule.to === 'accepted' || rule.to === 'confirmed') {
      assertRequestFresh(booking, now);
    }

    let lockRefs: FirebaseFirestore.DocumentReference[] = [];
    let lockSnaps: FirebaseFirestore.DocumentSnapshot[] = [];
    if (rule.to === 'confirmed' || booking.status === 'confirmed') {
      const nights = stayNights(
        parseStayDate(booking.checkIn, 'checkIn'),
        parseStayDate(booking.checkOut, 'checkOut'),
      );
      lockRefs = nights.map((n) =>
        db.collection(NIGHT_LOCKS).doc(lockId(booking.listingId, n)),
      );
      lockSnaps = await Promise.all(lockRefs.map((r) => tx.get(r)));
    }

    if (rule.to === 'confirmed') {
      // Every requested night must be free before any lock is written.
      const taken = lockSnaps.findIndex((s) => s.exists);
      if (taken >= 0) {
        err(
          'BOOKING_CONFLICT',
          409,
          'One or more of these nights are already booked.',
        );
      }
    }

    // Write phase.
    if (rule.to === 'confirmed') {
      const at = nowIso();
      for (let i = 0; i < lockRefs.length; i++) {
        tx.set(lockRefs[i]!, {
          listingId: booking.listingId,
          date: lockRefs[i]!.id.slice(-8),
          bookingId: booking.bookingId,
          createdAt: at,
        });
      }
    } else if (booking.status === 'confirmed') {
      // cancel / complete — release only this booking's own locks.
      for (let i = 0; i < lockSnaps.length; i++) {
        const s = lockSnaps[i]!;
        if (s.exists && s.data()?.bookingId === booking.bookingId) {
          tx.delete(lockRefs[i]!);
        }
      }
    }

    const at = nowIso();
    const note = transitionNote(noteRaw);
    const patch: Record<string, unknown> = {
      status: rule.to,
      updatedAt: at,
      version: booking.version + 1,
      statusHistory: [
        ...booking.statusHistory,
        {
          status: rule.to,
          at,
          by: uid,
          ...(note ? { note } : {}),
        },
      ],
    };
    tx.update(ref, patch);

    emitOutboxEvent(tx, db, {
      eventType:
        rule.to === 'declined'
          ? 'booking.declined'
          : rule.to === 'cancelled'
            ? 'booking.cancelled'
            : rule.to === 'completed'
              ? 'booking.completed'
              : `booking.${rule.to === 'accepted' ? 'accepted' : 'confirmed'}`,
      aggregateType: 'rental_booking',
      aggregateId: booking.bookingId,
      aggregateVersion: booking.version + 1,
      correlationId,
      actorUid: uid,
      payload: { listingId: booking.listingId },
    });
    return { ...booking, ...(patch as Partial<RentalBooking>) } as RentalBooking;
  });
}

/** Customer-side transition: cancel a non-terminal booking. */
export async function customerTransition(
  db: Firestore,
  uid: string,
  bookingId: string,
  action: 'cancel',
  noteRaw: unknown,
  expectedVersion: number | null,
  correlationId: string,
  now: Date,
): Promise<RentalBooking> {
  if (action !== 'cancel') {
    err('VALIDATION_ERROR', 400, "action must be 'cancel'.");
  }
  const ref = db.collection(BOOKINGS).doc(bookingId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
    const booking = snap.data() as RentalBooking;
    if (booking.guestUid !== uid) {
      err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
    }
    if (expectedVersion != null && expectedVersion !== booking.version) {
      err('STALE_BOOKING_VERSION', 409, 'Booking changed; refresh and retry.');
    }
    if (!['requested', 'accepted', 'confirmed'].includes(booking.status)) {
      err(
        'INVALID_STATUS_TRANSITION',
        409,
        `Cannot cancel a booking in status '${booking.status}'.`,
      );
    }

    // Confirmed bookings hold locks — release them in the same commit.
    if (booking.status === 'confirmed') {
      await releaseLocksInsideTx(tx, db, booking);
    }

    const at = nowIso();
    const note = transitionNote(noteRaw);
    const patch: Record<string, unknown> = {
      status: 'cancelled',
      updatedAt: at,
      version: booking.version + 1,
      statusHistory: [
        ...booking.statusHistory,
        {
          status: 'cancelled',
          at,
          by: uid,
          ...(note ? { note } : {}),
        },
      ],
    };
    tx.update(ref, patch);
    emitOutboxEvent(tx, db, {
      eventType: 'booking.cancelled',
      aggregateType: 'rental_booking',
      aggregateId: booking.bookingId,
      aggregateVersion: booking.version + 1,
      correlationId,
      actorUid: uid,
      payload: { listingId: booking.listingId },
    });
    return { ...booking, ...(patch as Partial<RentalBooking>) } as RentalBooking;
  });
}

// ── Reads ───────────────────────────────────────────────────────────────────

export async function getBooking(
  db: Firestore,
  uid: string,
  bookingId: string,
): Promise<RentalBooking> {
  const snap = await db.collection(BOOKINGS).doc(bookingId).get();
  if (!snap.exists) err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
  const booking = snap.data() as RentalBooking;
  if (booking.guestUid !== uid && booking.ownerUid !== uid) {
    err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
  }
  return booking;
}

interface Cursor {
  v: unknown;
  id: string;
}

function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c)).toString('base64url');
}

function decodeCursor(raw: string): Cursor {
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString()) as Cursor;
    if (c.id == null) throw new Error('bad');
    return c;
  } catch {
    err('VALIDATION_ERROR', 400, 'Invalid cursor.');
  }
}

/** role 'customer' = own requests (guestUid); 'vendor' = inbox (vendorId). */
export async function listBookings(
  db: Firestore,
  uid: string,
  role: 'customer' | 'vendor',
  opts: { status?: string; limit?: number; cursor?: string },
): Promise<{ items: RentalBooking[]; nextCursor: string | null }> {
  const field = role === 'vendor' ? 'vendorId' : 'guestUid';
  const value = role === 'vendor' ? `${uid}_rental` : uid;
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), PAGE_MAX);
  // Single-field filter only — a ==+orderBy composite index is deliberately
  // avoided so the query runs without extra index deployments; volumes per
  // guest/vendor are small enough to sort in memory.
  const snap = await db
    .collection(BOOKINGS)
    .where(field, '==', value)
    .limit(200)
    .get();
  let rows = snap.docs
    .map((d) => d.data() as RentalBooking)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (opts.status) rows = rows.filter((b) => b.status === opts.status);
  let cursor: Cursor | null = null;
  if (opts.cursor) cursor = decodeCursor(opts.cursor);
  if (cursor) {
    const idx = rows.findIndex((b) => b.bookingId === cursor!.id);
    if (idx >= 0) rows = rows.slice(idx + 1);
  }
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    items: page,
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ v: last.createdAt, id: last.bookingId })
        : null,
  };
}

/** Booked nights for the availability calendar: [from, to] inclusive. */
export async function listingAvailability(
  db: Firestore,
  uid: string | null,
  listingId: string,
  from: string,
  to: string,
): Promise<{ bookedDates: string[] }> {
  parseStayDate(from, 'from');
  parseStayDate(to, 'to');
  const fromKey = from.replace(/-/g, '');
  const toKey = to.replace(/-/g, '');
  if (toKey < fromKey) {
    err('VALIDATION_ERROR', 400, 'to must be on or after from.');
  }
  const snap = await db
    .collection(NIGHT_LOCKS)
    .where('listingId', '==', listingId)
    .limit(400)
    .get();
  // ==+range would need a composite index — filter the range in memory.
  const bookedDates = snap.docs
    .map((d) => String(d.data().date))
    .filter((key) => key >= fromKey && key <= toKey)
    .sort()
    .map((key) => `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`);
  return { bookedDates };
}

// ── Admin read-only ─────────────────────────────────────────────────────────

export async function adminListBookings(
  db: Firestore,
  filters: {
    status?: string;
    vendorId?: string;
    city?: string;
    listingId?: string;
    guestUid?: string;
    q?: string;
    limit?: number;
    cursor?: string;
  },
): Promise<{ items: RentalBooking[]; nextCursor: string | null; stats: Record<string, number> }> {
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), PAGE_MAX);
  // At most one == filter per query — combined filters are applied in
  // memory so no composite indexes are required for admin observability.
  let q = db.collection(BOOKINGS) as FirebaseFirestore.Query;
  if (filters.status) q = q.where('status', '==', filters.status);
  else if (filters.vendorId) q = q.where('vendorId', '==', filters.vendorId);
  else if (filters.listingId) q = q.where('listingId', '==', filters.listingId);
  else if (filters.guestUid) q = q.where('guestUid', '==', filters.guestUid);
  const snap = await q.limit(400).get();
  let rows = snap.docs
    .map((d) => d.data() as RentalBooking)
    .filter(
      (b) =>
        (!filters.status || b.status === filters.status) &&
        (!filters.vendorId || b.vendorId === filters.vendorId) &&
        (!filters.city ||
          (b.city ?? '')
            .toLowerCase()
            .includes(filters.city.trim().toLowerCase())) &&
        (!filters.listingId || b.listingId === filters.listingId) &&
        (!filters.guestUid || b.guestUid === filters.guestUid),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (filters.q) {
    const needle = filters.q.toLowerCase();
    rows = rows.filter(
      (b) =>
        b.listingTitle.toLowerCase().includes(needle) ||
        b.bookingId.toLowerCase().includes(needle) ||
        b.guestName.toLowerCase().includes(needle),
    );
  }
  const stats: Record<string, number> = {};
  for (const b of rows) stats[b.status] = (stats[b.status] ?? 0) + 1;
  stats.total = rows.length;
  let cursor: Cursor | null = null;
  if (filters.cursor) cursor = decodeCursor(filters.cursor);
  if (cursor) {
    const idx = rows.findIndex((b) => b.bookingId === cursor!.id);
    rows = idx >= 0 ? rows.slice(idx + 1) : rows;
  }
  const page = rows.slice(0, limit);
  return {
    items: page,
    nextCursor:
      rows.length > limit && page.length > 0
        ? encodeCursor({ v: null, id: page[page.length - 1]!.bookingId })
        : null,
    stats,
  };
}

export async function adminGetBooking(
  db: Firestore,
  bookingId: string,
): Promise<RentalBooking> {
  const snap = await db.collection(BOOKINGS).doc(bookingId).get();
  if (!snap.exists) err('BOOKING_NOT_FOUND', 404, 'Booking not found.');
  return snap.data() as RentalBooking;
}
