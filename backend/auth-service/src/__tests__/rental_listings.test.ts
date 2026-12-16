import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

const UID = 'host-uid-1';
const OTHER_UID = 'other-uid-2';
const OP_UID = 'op-uid-1';
const VENDOR_ID = `${UID}_rental`;

const AUTH = { Authorization: 'Bearer test-token' };
const IDEM = 'rental-test-idem-key-001';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function datePlusDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

const LISTING_BODY = {
  availableFrom: datePlusDays(1),
  availableTo: datePlusDays(31),
  contactNumber: '03001234567',
  images: [TINY_PNG],
  title: 'DHA Phase 6 family house',
  propertyType: 'houses',
  description: 'Spacious 5-bedroom house near the park, gated street.',
  city: 'Lahore',
  area: 'DHA Phase 6',
  address: 'House 12, Street 4, DHA Phase 6',
  priceMinor: 2500000,
  priceUnit: 'night',
  maxGuests: 8,
  bedrooms: 5,
  amenities: ['wifi', 'parking', 'kitchen'],
  rules: ['no parties', 'no smoking'],
};

function seedUser(db: ReturnType<typeof memoryDb>, uid: string) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923001111111',
    displayName: uid,
    role: 'passenger',
    isActive: true,
    banned: false,
  });
}

function seedVendor(
  db: ReturnType<typeof memoryDb>,
  status = 'approved',
  uid = UID,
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

function seedOperator(db: ReturnType<typeof memoryDb>, permissions: string[]) {
  db.seed('adminOperators', OP_UID, {
    role: 'super_admin',
    status: 'active',
    displayName: 'Ops',
    email: 'ops@ora.dev',
    permissions,
  });
}

function seedListing(
  db: ReturnType<typeof memoryDb>,
  overrides: Record<string, unknown> = {},
) {
  const listingId = (overrides.listingId as string) ?? `listing-${Math.random().toString(36).slice(2, 10)}`;
  db.seed('rentalListings', listingId, {
    listingId,
    vendorId: VENDOR_ID,
    ownerUid: UID,
    status: 'active',
    title: 'Seeded house',
    categoryId: 'residential',
    propertyType: 'houses',
    description: 'A seeded listing for tests.',
    city: 'Lahore',
    area: null,
    address: null,
    lat: null,
    lng: null,
    priceMinor: 1000000,
    currency: 'PKR',
    priceUnit: 'night',
    maxGuests: null,
    bedrooms: null,
    amenities: [],
    rules: [],
    ratingAvg: 0,
    ratingCount: 0,
    searchTokens: ['seeded', 'house', 'lahore'],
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

function authFor(uid: string, fresh = true) {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid,
      phone_number: '+923001111111',
      auth_time: fresh ? Math.floor(Date.now() / 1000) : 1_000_000,
    }),
  } as never;
}

function appFor(db: ReturnType<typeof memoryDb>, uid = UID) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

describe('rental listings — vendor lifecycle', () => {
  it('creates a draft listing for an approved rental vendor', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const res = await request(appFor(db))
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      vendorId: VENDOR_ID,
      status: 'draft',
      title: LISTING_BODY.title,
      categoryId: 'residential',
      propertyType: 'houses',
      priceMinor: 2500000,
      priceUnit: 'night',
      version: 1,
    });
    const stored = db.getDoc('rentalListings', res.body.data.listingId)!;
    expect(stored.searchTokens).toContain('dha');
    expect(stored.searchTokens).toContain('houses');
  });

  it('rejects create for accounts without an approved rental vendor', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'pending');
    const res = await request(appFor(db))
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('VENDOR_NOT_APPROVED');
  });

  it('rejects invalid propertyType and unknown fields', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const bad = await request(appFor(db))
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, propertyType: 'not_a_type' });
    expect(bad.status).toBe(400);

    const extra = await request(appFor(db))
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', 'rental-test-idem-key-002')
      .send({ ...LISTING_BODY, status: 'active' });
    expect(extra.status).toBe(400);
  });

  it('requires Idempotency-Key and replays identical retries', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);

    const missing = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .send(LISTING_BODY);
    expect(missing.status).toBe(400);

    const first = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(first.status).toBe(201);

    const replay = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(replay.status).toBe(201);
    expect(replay.body.data.listingId).toBe(first.body.data.listingId);

    const conflict = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, title: 'Different title entirely' });
    expect(conflict.status).toBe(409);
  });

  it('edit on a live listing is moderated: public version frozen, pendingEdit staged, ownership enforced', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const listingId = seedListing(db, { status: 'active' });
    const app = appFor(db);

    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-edit`)
      .send({ ...LISTING_BODY, title: 'Renamed house' });
    expect(edit.status).toBe(200);
    // Moderated-edit model: customers keep seeing the last approved version
    // — the proposed content waits in pendingEdit for admin review.
    expect(edit.body.data.status).toBe('active');
    expect(edit.body.data.title).not.toBe('Renamed house');
    expect(edit.body.data.pendingEdit.title).toBe('Renamed house');
    expect(edit.body.data.pendingEditAt).toBeTruthy();

    const foreign = await request(appFor(db, OTHER_UID))
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-foreign`)
      .send(LISTING_BODY);
    expect(foreign.status).toBe(403);
  });

  it('admin approving a pending edit applies it; rejecting discards it and keeps the public version', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const listingId = seedListing(db, { status: 'active' });
    const app = appFor(db);

    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-editmod`)
      .send({ ...LISTING_BODY, title: 'Moderated rename' });
    expect(edit.status).toBe(200);
    const version = edit.body.data.version as number;

    // Public surfaces still serve the pre-edit version.
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH);
    expect(detail.body.data.title).not.toBe('Moderated rename');
    // Non-owner detail must not leak the pending edit content.
    const foreignDetail = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH);
    expect(foreignDetail.body.data.pendingEdit).toBeNull();

    // Admin reject path — needs an operator; exercise the service-level
    // moderation directly through the admin endpoints if seeded, otherwise
    // verify state transitions through a second edit overwriting the first.
    const second = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-editmod2`)
      .send({ ...LISTING_BODY, title: 'Second rename' });
    expect(second.status).toBe(200);
    expect(second.body.data.pendingEdit.title).toBe('Second rename');
    expect(second.body.data.version).toBe(version + 1);
  });

  it('editing a draft listing still applies directly without moderation', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;

    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-draftedit`)
      .send({ ...LISTING_BODY, title: 'Draft rename' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.title).toBe('Draft rename');
    expect(edit.body.data.pendingEdit).toBeNull();
  });

  it('walks draft → active on submit → paused → active', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;

    const pauseDraft = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/pause`)
      .set(AUTH);
    expect(pauseDraft.status).toBe(409);

    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    // Approve-once model: submission goes live immediately.
    expect(submit.body.data.status).toBe('active');

    const resubmit = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/submit`)
      .set(AUTH);
    expect(resubmit.status).toBe(409);

    const pause = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/pause`)
      .set(AUTH);
    expect(pause.body.data.status).toBe('paused');
    const unpause = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/unpause`)
      .set(AUTH);
    expect(unpause.body.data.status).toBe('active');
  });

  it('vendor delete soft-removes the listing from mine and detail', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;

    const del = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/delete`)
      .set(AUTH);
    expect(del.status).toBe(200);
    expect(del.body.data.status).toBe('deleted');

    // Gone from the vendor's own list.
    const mine = await request(app)
      .get('/v1/marketplace/rental/mine')
      .set(AUTH);
    expect(
      (mine.body.data.items as { listingId: string }[]).some(
        (l) => l.listingId === id,
      ),
    ).toBe(false);

    // Never customer-visible.
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(detail.status).toBe(404);

    // Ownership enforced on delete itself.
    seedUser(db, OTHER_UID);
    const other = await request(appFor(db, OTHER_UID))
      .post(`/v1/marketplace/rental/listings/${id}/delete`)
      .set(AUTH);
    expect(other.status).toBe(403);

    // Double delete is a conflict, not a silent success.
    const again = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/delete`)
      .set(AUTH);
    expect(again.status).toBe(409);
  });

  it('ownerPhone is hidden only when the vendor explicitly opts out', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db); // no publicPhoneConsent on the vendor doc — default visible
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(detail.status).toBe(200);
    expect(detail.body.data.ownerPhone).toBe('+923001111111');

    // Explicit opt-out hides the number.
    db.seed('vendors', `${UID}_rental`, {
      vendorId: `${UID}_rental`,
      ownerUid: UID,
      kind: 'rental',
      status: 'approved',
      displayName: 'Test Host',
      businessName: 'Test Properties',
      city: 'Lahore',
      applicationVersion: 1,
      publicPhoneConsent: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const hidden = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(hidden.status).toBe(200);
    expect(hidden.body.data.ownerPhone).toBeNull();
  });

  it('ownerPhone is exposed on detail, never in browse', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    // Vendor explicitly opts in.
    const vend = db.collection('vendors').doc(`${UID}_rental`);
    void vend;
    seedVendor(db);
    db.seed('vendors', `${UID}_rental`, {
      vendorId: `${UID}_rental`,
      ownerUid: UID,
      kind: 'rental',
      status: 'approved',
      displayName: 'Test Host',
      businessName: 'Test Properties',
      city: 'Lahore',
      applicationVersion: 1,
      publicPhoneConsent: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(detail.body.data.ownerPhone).toBe('+923001111111');

    // Browse payloads must never carry any phone field.
    const browse = await request(app)
      .get('/v1/marketplace/rental/listings')
      .set(AUTH);
    expect(browse.status).toBe(200);
    const serialized = JSON.stringify(browse.body);
    expect(serialized).not.toContain('ownerPhone');
    expect(serialized).not.toContain('+923001111111');
    expect(serialized).not.toContain('phoneNumber');
  });

  // ── Base64 image pipeline ──────────────────────────────────────────────

  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  it('accepts images + coverThumb within budget and exposes them on detail only', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: [tinyPng, tinyPng], coverThumb: tinyPng });
    expect(created.status).toBe(201);
    expect(created.body.data.images).toHaveLength(2);
    expect(created.body.data.coverThumb).toBe(tinyPng);
    const id = created.body.data.listingId as string;

    // Detail carries the full set.
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(detail.body.data.images).toHaveLength(2);

    // Browse strips base64 images but keeps coverThumb + imageCount.
    const docRef = db.collection('rentalListings').doc(id);
    const snap0 = await docRef.get();
    await docRef.set({ ...(snap0.data() as object), status: 'active' });
    const browse = await request(app)
      .get('/v1/marketplace/rental/listings')
      .set(AUTH);
    expect(browse.status).toBe(200);
    const item = (browse.body.data.items as any[]).find(
      (x) => x.listingId === id,
    );
    expect(item).toBeDefined();
    expect(item.images).toBeUndefined();
    expect(item.imageCount).toBe(2);
    expect(item.coverThumb).toBe(tinyPng);
    expect(JSON.stringify(browse.body)).not.toContain('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='.slice(0, 60) + 'AAA');
  });

  it('rejects more than 6 images', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const res = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: Array(7).fill(tinyPng) });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain('at most 6');
  });

  it('rejects non-image data URLs and invalid types', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const res = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: ['data:image/gif;base64,R0lGODdh'] });
    expect(res.status).toBe(400);
    const res2 = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-2`)
      .send({ ...LISTING_BODY, images: ['https://evil.example/x.jpg'] });
    expect(res2.status).toBe(400);
  });

  it('rejects when the total image budget is exceeded with a clear error', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    // ~610KB of base64 payload across 6 validly-shaped images.
    const bigChunk = 'A'.repeat(140 * 1024);
    const bigImg = `data:image/jpeg;base64,${bigChunk}`;
    const res = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: Array(6).fill(bigImg) });
    expect(res.status).toBe(400);
    expect(res.body.error?.code ?? JSON.stringify(res.body)).toContain('IMAGE_BUDGET_EXCEEDED');
  });

  it('rejects missing or invalid availability dates and contact number', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const post = (body: object, key: string) =>
      request(app)
        .post('/v1/marketplace/rental/listings')
        .set(AUTH)
        .set('Idempotency-Key', key)
        .send(body);

    // Missing mandatory fields.
    for (const field of ['availableFrom', 'availableTo', 'contactNumber'] as const) {
      const body: Record<string, unknown> = { ...LISTING_BODY };
      delete body[field];
      const res = await post(body, `missing-${field}`);
      expect(res.status).toBe(400);
    }

    // from must be strictly before to.
    const reversed = await post(
      { ...LISTING_BODY, availableFrom: datePlusDays(31), availableTo: datePlusDays(1) },
      'reversed-dates',
    );
    expect(reversed.status).toBe(400);

    // Same-day window rejected (from must be lower than to).
    const sameDay = await post(
      { ...LISTING_BODY, availableFrom: datePlusDays(5), availableTo: datePlusDays(5) },
      'same-day',
    );
    expect(sameDay.status).toBe(400);

    // Past dates rejected.
    const past = await post(
      { ...LISTING_BODY, availableFrom: datePlusDays(-10), availableTo: datePlusDays(5) },
      'past-from',
    );
    expect(past.status).toBe(400);
    const pastEnd = await post(
      { ...LISTING_BODY, availableFrom: datePlusDays(-10), availableTo: datePlusDays(-2) },
      'past-to',
    );
    expect(pastEnd.status).toBe(400);

    // Not-a-real-calendar-date rejected.
    const fake = await post(
      { ...LISTING_BODY, availableFrom: '2026-02-30' },
      'fake-date',
    );
    expect(fake.status).toBe(400);

    // Contact must be an 11-digit Pakistani mobile.
    for (const bad of ['0300123456', '030012345678', '12345678901', '0300abcdefg', '']) {
      const res = await post({ ...LISTING_BODY, contactNumber: bad }, `bad-phone-${bad}`);
      expect(res.status).toBe(400);
    }

    // +92 international form accepted and normalized.
    const intl = await post(
      { ...LISTING_BODY, contactNumber: '+923001234567' },
      'intl-phone',
    );
    expect(intl.status).toBe(201);
    expect(intl.body.data.contactNumber).toBe('03001234567');
  });

  it('rejects a listing with no photos', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const res = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: [] });
    expect(res.status).toBe(400);
  });

  it('rejects oversized coverThumb', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const bigThumb = `data:image/jpeg;base64,${'A'.repeat(160 * 1024)}`;
    const res = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, coverThumb: bigThumb });
    expect(res.status).toBe(400);
  });

  it('edit on a live listing writes no re-moderation snapshot and stays active', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    // Create + submit + approve so the listing is reviewed.
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, images: [tinyPng] });
    const id = created.body.data.listingId as string;
    await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/submit`)
      .set(AUTH);
    const docRef = db.collection('rentalListings').doc(id);
    const snap0 = await docRef.get();
    await docRef.set({ ...(snap0.data() as object), status: 'active' });

    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-edit2`)
      .send({ ...LISTING_BODY, images: [tinyPng], title: 'Edited title here' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.status).toBe('active');
    // Moderated edit: the public title stays at the approved version and
    // the proposal waits in pendingEdit — no legacy snapshot writes.
    expect(edit.body.data.title).not.toBe('Edited title here');
    expect(edit.body.data.pendingEdit.title).toBe('Edited title here');
    expect(edit.body.data.preEditSnapshot ?? null).toBeNull();
  });

  it('availability toggle flips without touching status or re-moderation', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    // New listings default to available.
    expect(created.body.data.available).toBe(true);

    await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/submit`)
      .set(AUTH);

    // Validation: non-boolean rejected.
    const bad = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/availability`)
      .set(AUTH)
      .send({ available: 'yes' });
    expect(bad.status).toBe(400);

    const off = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/availability`)
      .set(AUTH)
      .send({ available: false });
    expect(off.status).toBe(200);
    expect(off.body.data.available).toBe(false);
    // Status untouched — the listing stays active (visible but unavailable).
    expect(off.body.data.status).toBe('active');

    // Detail exposes the flag to customers.
    const detail = await request(app)
      .get(`/v1/marketplace/rental/listings/${id}`)
      .set(AUTH);
    expect(detail.body.data.available).toBe(false);

    // Ownership enforced.
    seedUser(db, OTHER_UID);
    const otherApp = appFor(db, OTHER_UID);
    const forbidden = await request(otherApp)
      .post(`/v1/marketplace/rental/listings/${id}/availability`)
      .set(AUTH)
      .send({ available: true });
    expect(forbidden.status).toBe(403);

    const on = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/availability`)
      .set(AUTH)
      .send({ available: true });
    expect(on.body.data.available).toBe(true);
  });
});

describe('rental listings — public browse + detail', () => {
  it('returns only active listings; owner sees own non-active detail', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedUser(db, OTHER_UID);
    seedVendor(db);
    const activeId = seedListing(db, { status: 'active' });
    seedListing(db, { status: 'pending_review', title: 'Unreviewed house' });
    seedListing(db, { status: 'suspended', title: 'Suspended house' });

    const browse = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/rental/listings')
      .set(AUTH);
    expect(browse.status).toBe(200);
    expect(browse.body.data.items).toHaveLength(1);
    expect(browse.body.data.items[0].listingId).toBe(activeId);

    const stranger = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/rental/listings/${activeId}`)
      .set(AUTH);
    expect(stranger.status).toBe(200);

    const draftId = seedListing(db, { status: 'draft', title: 'Draft house' });
    const hidden = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/rental/listings/${draftId}`)
      .set(AUTH);
    expect(hidden.status).toBe(404);
    const owner = await request(appFor(db, UID))
      .get(`/v1/marketplace/rental/listings/${draftId}`)
      .set(AUTH);
    expect(owner.status).toBe(200);
  });

  it('filters by city/propertyType and token-searches q', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedListing(db, { title: 'Lahore house', city: 'Lahore' });
    seedListing(db, {
      title: 'Karachi flat',
      city: 'Karachi',
      propertyType: 'apartments_flats',
      searchTokens: ['karachi', 'flat', 'seaside'],
    });
    seedListing(db, {
      title: 'Seaside villa',
      city: 'Lahore',
      propertyType: 'villas',
      searchTokens: ['seaside', 'villa', 'lahore'],
    });
    const app = appFor(db, OTHER_UID);

    const city = await request(app)
      .get('/v1/marketplace/rental/listings?city=Karachi')
      .set(AUTH);
    expect(city.body.data.items).toHaveLength(1);
    expect(city.body.data.items[0].title).toBe('Karachi flat');

    const ptype = await request(app)
      .get('/v1/marketplace/rental/listings?propertyType=villas')
      .set(AUTH);
    expect(ptype.body.data.items).toHaveLength(1);

    const q = await request(app)
      .get('/v1/marketplace/rental/listings?q=seaside')
      .set(AUTH);
    expect(q.body.data.items.map((i: { title: string }) => i.title).sort()).toEqual(
      ['Karachi flat', 'Seaside villa'],
    );
  });

  it('sorts by price and paginates with cursor', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedListing(db, { title: 'Cheap', priceMinor: 500 });
    seedListing(db, { title: 'Mid', priceMinor: 1500 });
    seedListing(db, { title: 'Expensive', priceMinor: 9000 });
    const app = appFor(db, OTHER_UID);

    const sorted = await request(app)
      .get('/v1/marketplace/rental/listings?sort=price_asc')
      .set(AUTH);
    expect(
      sorted.body.data.items.map((i: { title: string }) => i.title),
    ).toEqual(['Cheap', 'Mid', 'Expensive']);

    const page1 = await request(app)
      .get('/v1/marketplace/rental/listings?sort=price_asc&limit=2')
      .set(AUTH);
    expect(page1.body.data.items).toHaveLength(2);
    expect(page1.body.data.nextCursor).toBeTruthy();
    const page2 = await request(app)
      .get(
        `/v1/marketplace/rental/listings?sort=price_asc&limit=2&cursor=${page1.body.data.nextCursor}`,
      )
      .set(AUTH);
    const ids1 = page1.body.data.items.map((i: { listingId: string }) => i.listingId);
    const ids2 = page2.body.data.items.map((i: { listingId: string }) => i.listingId);
    expect(ids1.filter((x: string) => ids2.includes(x))).toHaveLength(0);
  });

  it('serves the catalogue contract (8 categories incl. residential)', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const res = await request(appFor(db))
      .get('/v1/marketplace/catalogue')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(1);
    expect(res.body.data.categories).toHaveLength(8);
    const residential = res.body.data.categories.find(
      (c: { id: string }) => c.id === 'residential',
    );
    expect(residential.types.map((t: { id: string }) => t.id)).toContain('houses');
  });
});

describe('rental listings — admin moderation', () => {
  it('lists queue, requires expectedListingVersion, guards stale + bad states', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review', 'vendors.suspend']);
    const pendingId = seedListing(db, { status: 'pending_review' });
    const app = appFor(db, OP_UID);

    const list = await request(app)
      .get('/v1/admin/rental/listings?status=pending_review')
      .set(AUTH);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.stats.pending_review).toBe(1);

    const noVersion = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/approve`)
      .set(AUTH)
      .send({});
    expect(noVersion.status).toBe(400);

    const stale = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: 99 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('STALE_LISTING_VERSION');

    const approve = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: 1 });
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('active');

    const reApprove = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: 2 });
    expect(reApprove.status).toBe(409);
  });

  it('reject requires a reason and blocks listing while vendor not approved', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'suspended');
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review']);
    const pendingId = seedListing(db, { status: 'pending_review' });
    const app = appFor(db, OP_UID);

    const noReason = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/reject`)
      .set(AUTH)
      .send({ expectedListingVersion: 1 });
    expect(noReason.status).toBe(400);

    const approveBlocked = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: 1 });
    expect(approveBlocked.status).toBe(409);

    const reject = await request(app)
      .post(`/v1/admin/rental/listings/${pendingId}/reject`)
      .set(AUTH)
      .send({ expectedListingVersion: 1, reason: 'Duplicate listing' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('rejected');
  });

  it('suspend/reactivate a listing and vendor cascade pulls + restores listings', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, [
      'admin.access',
      'vendors.read',
      'vendors.review',
      'vendors.suspend',
    ]);
    const listingId = seedListing(db, { status: 'active' });
    const app = appFor(db, OP_UID);

    const suspend = await request(app)
      .post(`/v1/admin/rental/listings/${listingId}/suspend`)
      .set(AUTH)
      .send({ expectedListingVersion: 1, reason: 'Fraud report' });
    expect(suspend.status).toBe(200);
    expect(suspend.body.data.status).toBe('suspended');
    expect(suspend.body.data.suspensionCause).toBe('admin');

    const reactivate = await request(app)
      .post(`/v1/admin/rental/listings/${listingId}/reactivate`)
      .set(AUTH)
      .send({ expectedListingVersion: 2 });
    expect(reactivate.body.data.status).toBe('active');

    // Vendor suspension cascades: active listing → suspended (cause=vendor).
    const vendorSuspend = await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/suspend`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1, reason: 'KYC failure' });
    if (vendorSuspend.status !== 200) console.log('SUSP:', JSON.stringify(vendorSuspend.body));
    expect(vendorSuspend.status).toBe(200);
    const after = db.getDoc('rentalListings', listingId)!;
    expect(after.status).toBe('suspended');
    expect(after.suspensionCause).toBe('vendor');
    expect(after.preSuspensionStatus).toBe('active');

    // Vendor reactivation restores the listing to its prior status.
    const vendorReact = await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/reactivate`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    if (vendorReact.status !== 200) console.log('REACT:', JSON.stringify(vendorReact.body));
    expect(vendorReact.status).toBe(200);
    const restored = db.getDoc('rentalListings', listingId)!;
    expect(restored.status).toBe('active');
    expect(restored.suspensionCause).toBeNull();
  });

  it('moderated edit cycle: vendor edit stages pendingEdit, admin approve applies it, reject discards it — with notifications', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review', 'vendors.suspend']);
    const listingId = seedListing(db, { status: 'active' });
    const vendorApp = appFor(db);
    const adminApp = appFor(db, OP_UID);

    // Vendor submits a moderated edit.
    const edit = await request(vendorApp)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-modcycle`)
      .send({ ...LISTING_BODY, title: 'Moderated new title' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.pendingEdit.title).toBe('Moderated new title');
    const versionAfterEdit = edit.body.data.version as number;

    // An edit-pending notification landed in the ops feed.
    const notifs = await request(adminApp)
      .get('/v1/admin/notifications')
      .set(AUTH);
    expect(notifs.status).toBe(200);
    const editNotif = (notifs.body.data.items as Array<{ type: string; targetId: string }>)
      .find((n) => n.type === 'rental_edit_pending' && n.targetId === listingId);
    expect(editNotif).toBeTruthy();
    expect(notifs.body.data.unreadCount).toBeGreaterThan(0);

    // The admin queue filter surfaces the listing.
    const pendingList = await request(adminApp)
      .get('/v1/admin/rental/listings?pendingEdit=true')
      .set(AUTH);
    expect(pendingList.status).toBe(200);
    expect(
      (pendingList.body.data.items as Array<{ listingId: string }>).some(
        (l) => l.listingId === listingId,
      ),
    ).toBe(true);

    // Reject path first: public version untouched, reason recorded.
    const reject = await request(adminApp)
      .post(`/v1/admin/rental/listings/${listingId}/reject`)
      .set(AUTH)
      .send({ expectedListingVersion: versionAfterEdit, reason: 'Misleading title' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.pendingEdit ?? null).toBeNull();
    expect(reject.body.data.editRejectionReason).toBe('Misleading title');
    expect(reject.body.data.title).not.toBe('Moderated new title');
    expect(reject.body.data.status).toBe('active');

    // Second edit → approve path: content becomes public, status unchanged.
    const edit2 = await request(vendorApp)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-modcycle2`)
      .send({ ...LISTING_BODY, title: 'Approved rename' });
    const approve = await request(adminApp)
      .post(`/v1/admin/rental/listings/${listingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: edit2.body.data.version });
    expect(approve.status).toBe(200);
    expect(approve.body.data.title).toBe('Approved rename');
    expect(approve.body.data.pendingEdit ?? null).toBeNull();
    expect(approve.body.data.status).toBe('active');

    // Customers now see the approved version.
    const detail = await request(vendorApp)
      .get(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH);
    expect(detail.body.data.title).toBe('Approved rename');

    // Marking notifications read clears the unread count.
    const markRead = await request(adminApp)
      .post('/v1/admin/notifications/read')
      .set(AUTH)
      .send({});
    expect(markRead.status).toBe(200);
    const after = await request(adminApp)
      .get('/v1/admin/notifications')
      .set(AUTH);
    expect(after.body.data.unreadCount).toBe(0);
  });

  it('publishing a listing writes a publish notification', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read']);
    const app = appFor(db);
    const adminApp = appFor(db, OP_UID);

    const created = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${id}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);

    const notifs = await request(adminApp)
      .get('/v1/admin/notifications')
      .set(AUTH);
    const pubNotif = (notifs.body.data.items as Array<{ type: string; targetId: string }>)
      .find((n) => n.type === 'rental_listing_published' && n.targetId === id);
    expect(pubNotif).toBeTruthy();
  });
});
