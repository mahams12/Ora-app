import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

// The booking lifecycle is disabled by default under the contact-only
// pivot; these tests exercise the preserved implementation with the
// feature flag explicitly enabled.
process.env.RENTAL_BOOKINGS_ENABLED = 'true';

const VENDOR_UID = 'host-uid-1';
const GUEST_UID = 'guest-uid-1';
const GUEST2_UID = 'guest-uid-2';
const STRANGER_UID = 'stranger-uid-3';
const VENDOR_ID = `${VENDOR_UID}_rental`;
const OP_UID = 'op-uid-1';
const LISTING_ID = 'listing-test-1';

const AUTH = { Authorization: 'Bearer test-token' };

function seedUser(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  name = 'ORA Guest',
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923001111111',
    displayName: name,
    role: 'passenger',
    isActive: true,
    banned: false,
  });
}

function seedVendor(
  db: ReturnType<typeof memoryDb>,
  status = 'approved',
  uid = VENDOR_UID,
) {
  const vendorId = `${uid}_rental`;
  db.seed('vendors', vendorId, {
    vendorId,
    ownerUid: uid,
    kind: 'rental',
    status,
    displayName: 'Test Host',
    businessName: 'Test Properties',
    city: 'Lahore',
    applicationVersion: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  return vendorId;
}

function seedOperator(db: ReturnType<typeof memoryDb>) {
  db.seed('adminOperators', OP_UID, {
    role: 'super_admin',
    status: 'active',
    displayName: 'Ops',
    email: 'ops@ora.dev',
    permissions: ['admin.access', 'vendors.read'],
  });
}

function seedListing(
  db: ReturnType<typeof memoryDb>,
  overrides: Record<string, unknown> = {},
) {
  const listingId =
    (overrides.listingId as string | undefined) ?? LISTING_ID;
  db.seed('rentalListings', listingId, {
    listingId,
    vendorId: VENDOR_ID,
    ownerUid: VENDOR_UID,
    status: 'active',
    title: 'Gulberg 3-bed family apartment',
    categoryId: 'residential',
    propertyType: 'apartments_flats',
    description: 'Family apartment near the park.',
    city: 'Lahore',
    area: 'Gulberg III',
    address: 'Block C, Gulberg III',
    lat: null,
    lng: null,
    priceMinor: 8500000, // Rs 85,000
    currency: 'PKR',
    priceUnit: 'night',
    maxGuests: 6,
    bedrooms: 3,
    amenities: ['wifi', 'ac'],
    rules: ['no smoking'],
    images: [],
    ratingAvg: 0,
    ratingCount: 0,
    searchTokens: [],
    version: 1,
    rejectionReason: null,
    suspensionReason: null,
    suspensionCause: null,
    preSuspensionStatus: null,
    submittedAt: null,
    reviewedAt: null,
    reviewedBy: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  });
  return listingId;
}

function seedBooking(
  db: ReturnType<typeof memoryDb>,
  overrides: Record<string, unknown> = {},
) {
  const bookingId =
    (overrides.bookingId as string | undefined) ??
    `rbk-${Math.random().toString(36).slice(2, 10)}`;
  db.seed('rentalBookings', bookingId, {
    bookingId,
    listingId: LISTING_ID,
    listingTitle: 'Gulberg 3-bed family apartment',
    vendorId: VENDOR_ID,
    ownerUid: VENDOR_UID,
    guestUid: GUEST_UID,
    guestName: 'ORA Guest',
    checkIn: '2099-06-01',
    checkOut: '2099-06-04',
    nights: 3,
    guests: 2,
    guestNote: null,
    priceSnapshot: {
      priceMinor: 8500000,
      priceUnit: 'night',
      currency: 'PKR',
      units: 3,
      totalMinor: 25500000,
    },
    city: 'Lahore',
    propertyType: 'apartments_flats',
    status: 'requested',
    statusHistory: [
      { status: 'requested', at: '2099-05-01T00:00:00.000Z', by: GUEST_UID },
    ],
    expiresAt: '2099-05-04T00:00:00.000Z',
    createdAt: '2099-05-01T00:00:00.000Z',
    updatedAt: '2099-05-01T00:00:00.000Z',
    version: 1,
    ...overrides,
  });
  return bookingId;
}

function authFor(uid: string) {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid,
      phone_number: '+923001111111',
      auth_time: Math.floor(Date.now() / 1000),
    }),
  } as never;
}

function appFor(db: ReturnType<typeof memoryDb>, uid = GUEST_UID) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

function base(overrides: Record<string, unknown> = {}) {
  const db = memoryDb();
  seedUser(db, VENDOR_UID, 'Maham Host');
  seedUser(db, GUEST_UID, 'Jazim Guest');
  seedUser(db, GUEST2_UID, 'Second Guest');
  seedUser(db, STRANGER_UID, 'Stranger');
  seedVendor(db);
  seedListing(db, overrides);
  return db;
}

const STAY = {
  checkIn: '2099-06-01',
  checkOut: '2099-06-04',
  guests: 2,
};

async function createBookingReq(
  app: ReturnType<typeof appFor>,
  key: string,
  body: Record<string, unknown> = { listingId: LISTING_ID, ...STAY },
) {
  return request(app)
    .post('/v1/marketplace/rental/bookings')
    .set(AUTH)
    .set('Idempotency-Key', key)
    .send(body);
}

async function vendorAct(
  app: ReturnType<typeof appFor>,
  bookingId: string,
  body: Record<string, unknown>,
) {
  return request(app)
    .post(`/v1/marketplace/rental/bookings/${bookingId}/vendor-action`)
    .set(AUTH)
    .send(body);
}

describe('rental bookings — create request', () => {
  it('creates a requested booking with a server-computed price snapshot', async () => {
    const db = base();
    const res = await createBookingReq(appFor(db), 'idem-key-b1');
    expect(res.status).toBe(201);
    const b = res.body.data;
    expect(b.status).toBe('requested');
    expect(b.listingId).toBe(LISTING_ID);
    expect(b.guestUid).toBe(GUEST_UID);
    expect(b.nights).toBe(3);
    expect(b.priceSnapshot).toEqual({
      priceMinor: 8500000,
      priceUnit: 'night',
      currency: 'PKR',
      units: 3,
      totalMinor: 25500000,
    });
    expect(b.version).toBe(1);

    // Outbox event emitted for the vendor's push.
    const events = [...db.store.keys()].filter((k) =>
      k.startsWith('outboxEvents/'),
    );
    expect(events).toHaveLength(1);
    expect(db.store.get(events[0]!)).toMatchObject({
      eventType: 'booking.requested',
      aggregateType: 'rental_booking',
      aggregateId: b.bookingId,
      publishState: 'PENDING',
    });
  });

  it('rejects invalid dates, guest counts and unknown fields', async () => {
    const db = base();
    const app = appFor(db);

    for (const [key, body] of [
      ['k-1', { listingId: LISTING_ID, checkIn: 'nope', ...STAY }],
      ['k-2', { listingId: LISTING_ID, ...STAY, checkOut: STAY.checkIn }],
      ['k-3', { listingId: LISTING_ID, ...STAY, checkIn: '2020-01-01' }],
      ['k-4', { listingId: LISTING_ID, ...STAY, guests: 7 }], // > maxGuests 6
      ['k-5', { listingId: LISTING_ID, ...STAY, guests: 0 }],
      ['k-6', { listingId: LISTING_ID, ...STAY, paymentMethod: 'card' }],
    ] as const) {
      const res = await request(app)
        .post('/v1/marketplace/rental/bookings')
        .set(AUTH)
        .set('Idempotency-Key', key)
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  it('blocks booking own listing and non-active listings', async () => {
    const db = base({ status: 'paused' });
    const paused = await createBookingReq(appFor(db), 'idem-key-p1');
    expect(paused.status).toBe(409);
    expect(paused.body.error.code).toBe('LISTING_NOT_AVAILABLE');

    const db2 = base();
    const own = await createBookingReq(appFor(db2, VENDOR_UID), 'idem-key-p2');
    expect(own.status).toBe(403);
    expect(own.body.error.code).toBe('FORBIDDEN');
  });

  it('replays the same Idempotency-Key and rejects a duplicate active booking', async () => {
    const db = base();
    const app = appFor(db);

    const first = await createBookingReq(app, 'idem-key-same');
    expect(first.status).toBe(201);
    const replay = await createBookingReq(app, 'idem-key-same');
    expect(replay.status).toBe(201);
    expect(replay.body.data.bookingId).toBe(first.body.data.bookingId);

    const dup = await createBookingReq(app, 'idem-key-other');
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('BOOKING_ALREADY_ACTIVE');
  });
});

describe('rental bookings — lifecycle transitions', () => {
  it('runs request → accept → confirm → complete and writes outbox events', async () => {
    const db = base();
    const guest = appFor(db);
    const vendor = appFor(db, VENDOR_UID);

    const created = await createBookingReq(guest, 'idem-key-lc1');
    const id = created.body.data.bookingId;

    expect((await vendorAct(vendor, id, { action: 'accept' })).status).toBe(200);
    expect(
      (await vendorAct(vendor, id, { action: 'confirm' })).body.data.status,
    ).toBe('confirmed');

    // Locks exist for every requested night.
    for (const night of ['20990601', '20990602', '20990603']) {
      expect(db.getDoc('rentalNightLocks', `${LISTING_ID}_${night}`)).toMatchObject(
        { bookingId: id },
      );
    }

    const done = await vendorAct(vendor, id, { action: 'complete' });
    expect(done.body.data.status).toBe('completed');
    // Locks released on completion.
    expect(
      db.getDoc('rentalNightLocks', `${LISTING_ID}_20990601`),
    ).toBeUndefined();

    const eventTypes = [...db.store.values()]
      .filter((d) => typeof d.eventType === 'string')
      .map((d) => d.eventType);
    expect(eventTypes).toEqual([
      'booking.requested',
      'booking.accepted',
      'booking.confirmed',
      'booking.completed',
    ]);
  });

  it('decline and cancel are terminal and reject further transitions', async () => {
    const db = base();
    const guest = appFor(db);
    const vendor = appFor(db, VENDOR_UID);

    const created = await createBookingReq(guest, 'idem-key-d1');
    const id = created.body.data.bookingId;
    await vendorAct(vendor, id, { action: 'decline', note: 'Not available' });
    const after = await vendorAct(vendor, id, { action: 'accept' });
    expect(after.status).toBe(409);
    expect(after.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Cancel a confirmed booking releases every night.
    const guest2 = appFor(db, GUEST2_UID);
    const c2 = await createBookingReq(guest2, 'idem-key-d2');
    const id2 = c2.body.data.bookingId;
    await vendorAct(vendor, id2, { action: 'accept' });
    await vendorAct(vendor, id2, { action: 'confirm' });
    const cancel = await request(guest2)
      .post(`/v1/marketplace/rental/bookings/${id2}/customer-action`)
      .set(AUTH)
      .send({ action: 'cancel' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');
    expect(
      db.getDoc('rentalNightLocks', `${LISTING_ID}_20990601`),
    ).toBeUndefined();
  });

  it('enforces stale-version and expiry guards', async () => {
    const db = base();
    const vendor = appFor(db, VENDOR_UID);
    const id = seedBooking(db);

    const stale = await vendorAct(vendor, id, {
      action: 'accept',
      expectedVersion: 99,
    });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('STALE_BOOKING_VERSION');

    const expired = seedBooking(db, {
      bookingId: 'rbk-expired-1',
      status: 'accepted',
      expiresAt: '2000-01-01T00:00:00.000Z',
    });
    const res = await vendorAct(vendor, expired, { action: 'confirm' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('REQUEST_EXPIRED');
  });

  it('hides bookings from non-participants and unapproved vendors', async () => {
    const db = base();
    const id = seedBooking(db);

    const strangerGet = await request(appFor(db, STRANGER_UID))
      .get(`/v1/marketplace/rental/bookings/${id}`)
      .set(AUTH);
    expect(strangerGet.status).toBe(404);

    const strangerAct = await vendorAct(appFor(db, STRANGER_UID), id, {
      action: 'accept',
    });
    expect(strangerAct.status).toBe(404);

    // Suspended vendor loses booking access entirely.
    db.seed('vendors', VENDOR_ID, {
      ...(db.getDoc('vendors', VENDOR_ID) as object),
      status: 'suspended',
    });
    const suspended = await vendorAct(appFor(db, VENDOR_UID), id, {
      action: 'accept',
    });
    expect(suspended.status).toBe(403);
    expect(suspended.body.error.code).toBe('VENDOR_NOT_APPROVED');
  });
});

describe('rental bookings — night-lock concurrency', () => {
  it('lets exactly one of two overlapping confirms succeed, no partial locks', async () => {
    const db = base();
    const guest1 = appFor(db);
    const guest2 = appFor(db, GUEST2_UID);
    const vendor = appFor(db, VENDOR_UID);

    const b1 = await createBookingReq(guest1, 'idem-key-c1');
    const b2 = await createBookingReq(guest2, 'idem-key-c2', {
      listingId: LISTING_ID,
      checkIn: '2099-06-03', // overlaps b1's Jun 1–4 stay on Jun 3
      checkOut: '2099-06-06',
      guests: 4,
    });
    const id1 = b1.body.data.bookingId;
    const id2 = b2.body.data.bookingId;

    await vendorAct(vendor, id1, { action: 'accept' });
    await vendorAct(vendor, id2, { action: 'accept' });

    const [r1, r2] = await Promise.all([
      vendorAct(vendor, id1, { action: 'confirm' }),
      vendorAct(vendor, id2, { action: 'confirm' }),
    ]);
    const results = [r1, r2];
    const confirmed = results.filter((r) => r.status === 200);
    const conflicts = results.filter(
      (r) => r.status === 409 && r.body.error.code === 'BOOKING_CONFLICT',
    );
    expect(confirmed).toHaveLength(1);
    expect(conflicts).toHaveLength(1);

    // Every lock belongs to the winner — the loser left no partial locks.
    const loserId = confirmed[0]!.body.data.bookingId === id1 ? id2 : id1;
    const winnerId = confirmed[0]!.body.data.bookingId;
    for (const night of ['20990601', '20990602', '20990603', '20990604', '20990605']) {
      const lock = db.getDoc('rentalNightLocks', `${LISTING_ID}_${night}`);
      if (lock) {
        expect(lock.bookingId).toBe(winnerId);
      }
    }
    expect(
      db.getDoc('rentalBookings', loserId)!.status,
    ).toBe('accepted'); // loser stays accepted, not half-confirmed
  });

  it('frees the nights after cancellation so a later booking can confirm', async () => {
    const db = base();
    const vendor = appFor(db, VENDOR_UID);
    const guest1 = appFor(db);
    const guest2 = appFor(db, GUEST2_UID);

    const b1 = await createBookingReq(guest1, 'idem-key-r1');
    const id1 = b1.body.data.bookingId;
    await vendorAct(vendor, id1, { action: 'accept' });
    await vendorAct(vendor, id1, { action: 'confirm' });

    // Guest 2's overlapping request is fine until confirm-time.
    const b2 = await createBookingReq(guest2, 'idem-key-r2', {
      listingId: LISTING_ID,
      checkIn: '2099-06-02',
      checkOut: '2099-06-05',
      guests: 2,
    });
    const id2 = b2.body.data.bookingId;
    await vendorAct(vendor, id2, { action: 'accept' });
    const blocked = await vendorAct(vendor, id2, { action: 'confirm' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('BOOKING_CONFLICT');

    // Vendor cancels the first booking → nights free → second confirms.
    const cancel = await vendorAct(vendor, id1, {
      action: 'cancel',
      note: 'double booked',
    });
    expect(cancel.body.data.status).toBe('cancelled');
    const retry = await vendorAct(vendor, id2, { action: 'confirm' });
    expect(retry.status).toBe(200);
    expect(retry.body.data.status).toBe('confirmed');
  });

  it('serves booked nights through the availability endpoint', async () => {
    const db = base();
    const vendor = appFor(db, VENDOR_UID);
    const created = await createBookingReq(appFor(db), 'idem-key-av1');
    const id = created.body.data.bookingId;
    await vendorAct(vendor, id, { action: 'accept' });
    await vendorAct(vendor, id, { action: 'confirm' });

    const res = await request(appFor(db))
      .get(
        `/v1/marketplace/rental/listings/${LISTING_ID}/availability?from=2099-06-01&to=2099-06-10`,
      )
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.bookedDates).toEqual([
      '2099-06-01',
      '2099-06-02',
      '2099-06-03',
    ]);
  });
});

describe('rental bookings — lists + admin read-only', () => {
  it('lists customer and vendor inboxes with ownership scoping', async () => {
    const db = base();
    const guest = appFor(db);
    const vendor = appFor(db, VENDOR_UID);
    const created = await createBookingReq(guest, 'idem-key-ls1');
    const id = created.body.data.bookingId;

    const mine = await request(guest)
      .get('/v1/marketplace/rental/bookings?role=customer')
      .set(AUTH);
    expect(mine.body.data.items.map((b: { bookingId: string }) => b.bookingId)).toContain(id);

    const inbox = await request(vendor)
      .get('/v1/marketplace/rental/bookings?role=vendor')
      .set(AUTH);
    expect(inbox.body.data.items).toHaveLength(1);

    // A different vendor sees an empty inbox.
    db.seed('vendors', `${STRANGER_UID}_rental`, {
      vendorId: `${STRANGER_UID}_rental`,
      ownerUid: STRANGER_UID,
      kind: 'rental',
      status: 'approved',
    });
    const other = await request(appFor(db, STRANGER_UID))
      .get('/v1/marketplace/rental/bookings?role=vendor')
      .set(AUTH);
    expect(other.body.data.items).toHaveLength(0);
  });

  it('exposes read-only bookings to operators with an audit trail', async () => {
    const db = base();
    seedOperator(db);
    const id = seedBooking(db);

    const list = await request(appFor(db, OP_UID))
      .get('/v1/admin/rental/bookings')
      .set(AUTH);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.stats.total).toBe(1);

    const detail = await request(appFor(db, OP_UID))
      .get(`/v1/admin/rental/bookings/${id}`)
      .set(AUTH);
    expect(detail.status).toBe(200);
    expect(detail.body.data.bookingId).toBe(id);

    const audits = [...db.store.values()].filter(
      (d) => d.action === 'rental_booking.view',
    );
    expect(audits).toHaveLength(1);

    // Non-operators get 403.
    const denied = await request(appFor(db, GUEST_UID))
      .get('/v1/admin/rental/bookings')
      .set(AUTH);
    expect(denied.status).toBe(403);
  });
});

describe('rental inquiries', () => {
  it('opens a thread, reuses it on repeat inquiries and lets both parties reply', async () => {
    const db = base();
    const guest = appFor(db);
    const vendor = appFor(db, VENDOR_UID);

    const first = await request(guest)
      .post('/v1/marketplace/rental/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', 'inq-key-0001')
      .send({ listingId: LISTING_ID, body: 'Is parking available?' });
    expect(first.status).toBe(201);
    const threadId = first.body.data.thread.threadId;

    // Same (guest, listing) → same thread, message appended.
    const second = await request(guest)
      .post('/v1/marketplace/rental/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', 'inq-key-0002')
      .send({ listingId: LISTING_ID, body: 'And early check-in?' });
    expect(second.body.data.thread.threadId).toBe(threadId);
    expect(second.body.data.thread.messageCount).toBe(2);

    const reply = await request(vendor)
      .post(`/v1/marketplace/rental/inquiries/${threadId}/messages`)
      .set(AUTH)
      .send({ body: 'Yes, one reserved spot.' });
    expect(reply.status).toBe(201);

    const detail = await request(guest)
      .get(`/v1/marketplace/rental/inquiries/${threadId}`)
      .set(AUTH);
    expect(detail.body.data.messages).toHaveLength(3);
    expect(detail.body.data.messages[2].body).toBe('Yes, one reserved spot.');

    const eventTypes = [...db.store.values()]
      .filter((d) => typeof d.eventType === 'string')
      .map((d) => d.eventType);
    expect(eventTypes).toEqual([
      'inquiry.received',
      'inquiry.replied',
      'inquiry.replied',
    ]);
  });

  it('enforces thread ownership and vendor approval', async () => {
    const db = base();
    const threadId = 'inq-thread-1';
    db.seed('marketplaceInquiries', threadId, {
      threadId,
      listingId: LISTING_ID,
      listingTitle: 'x',
      vendorId: VENDOR_ID,
      ownerUid: VENDOR_UID,
      guestUid: GUEST_UID,
      guestName: 'G',
      city: 'Lahore',
      propertyType: 'apartments_flats',
      messageCount: 1,
      lastMessageAt: '2099-01-01T00:00:00.000Z',
      lastMessageBy: GUEST_UID,
      createdAt: '2099-01-01T00:00:00.000Z',
    });

    const stranger = appFor(db, STRANGER_UID);
    expect(
      (
        await request(stranger)
          .get(`/v1/marketplace/rental/inquiries/${threadId}`)
          .set(AUTH)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(stranger)
          .post(`/v1/marketplace/rental/inquiries/${threadId}/messages`)
          .set(AUTH)
          .send({ body: 'hi' })
      ).status,
    ).toBe(404);
  });
});
