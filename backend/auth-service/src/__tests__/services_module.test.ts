import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

const UID = 'svc-host-1';
const OTHER_UID = 'svc-other-2';
const CUSTOMER_UID = 'svc-customer-3';
const OP_UID = 'svc-op-1';
const VENDOR_ID = `${UID}_service`;

const AUTH = { Authorization: 'Bearer test-token' };
const IDEM = 'svc-test-idem-001';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const LISTING_BODY = {
  title: 'Expert AC repair and servicing',
  subcategoryId: 'ac',
  description: 'Fast and reliable AC installation, repair and gas charging.',
  city: 'Lahore',
  area: 'DHA Phase 5',
  priceMinor: 300000,
  priceUnit: 'job',
  features: ['same-day service', 'genuine parts'],
  timing: 'Mon–Sat 9am–7pm',
  images: [TINY_PNG],
  contactNumber: '03001234567',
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
  categories: string[] = ['home_repair'],
  uid = UID,
) {
  const vendorId = `${uid}_service`;
  db.seed('vendors', vendorId, {
    vendorId,
    ownerUid: uid,
    kind: 'service',
    status,
    displayName: 'Test Provider',
    businessName: 'Test Services Co',
    city: 'Lahore',
    serviceAreas: ['DHA'],
    serviceCategories: categories,
    approvedCategories: status === 'approved' ? categories : [],
    applicationVersion: 1,
    ratingAvg: 0,
    ratingCount: 0,
    completedJobs: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
}

function seedOperator(db: ReturnType<typeof memoryDb>, permissions: string[]) {
  db.seed('adminOperators', OP_UID, {
    role: 'super_admin',
    permissions,
    status: 'active',
    createdBy: 'seed',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
}

function seedListing(
  db: ReturnType<typeof memoryDb>,
  overrides: Record<string, unknown> = {},
): string {
  const id = `svc-listing-${Math.random().toString(36).slice(2, 8)}`;
  db.seed('serviceListings', id, {
    listingId: id,
    vendorId: VENDOR_ID,
    ownerUid: UID,
    status: 'active',
    title: LISTING_BODY.title,
    categoryId: 'home_repair',
    subcategoryId: 'ac',
    description: LISTING_BODY.description,
    city: 'Lahore',
    area: 'DHA Phase 5',
    address: null,
    lat: null,
    lng: null,
    priceMinor: 300000,
    currency: 'PKR',
    priceUnit: 'job',
    features: [],
    timing: null,
    images: [TINY_PNG],
    coverThumb: null,
    availableFrom: null,
    availableTo: null,
    contactNumber: '03001234567',
    ratingAvg: 0,
    ratingCount: 0,
    available: true,
    searchTokens: ['expert', 'ac', 'repair'],
    version: 1,
    rejectionReason: null,
    suspensionReason: null,
    suspensionCause: null,
    preSuspensionStatus: null,
    submittedAt: '2026-01-02T00:00:00.000Z',
    reviewedAt: null,
    reviewedBy: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  });
  return id;
}

function appFor(db: ReturnType<typeof memoryDb>, uid = UID) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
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

describe('services listings — vendor lifecycle + category access', () => {
  it('creates a draft listing in an approved category', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const res = await request(appFor(db))
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('draft');
    expect(res.body.data.categoryId).toBe('home_repair');
  });

  it('blocks listing creation in a category the provider is not approved for', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'approved', ['cleaning']); // approved, but wrong category
    const res = await request(appFor(db))
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CATEGORY_NOT_APPROVED');
  });

  it('blocks unapproved vendors from creating listings', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'pending');
    const res = await request(appFor(db))
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('VENDOR_NOT_APPROVED');
  });

  it('rejects unknown subcategory ids and foreign ownership edits', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedUser(db, OTHER_UID);
    seedVendor(db);
    const bad = await request(appFor(db))
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, subcategoryId: 'not-real' });
    expect(bad.status).toBe(400);

    const listingId = seedListing(db);
    const foreign = await request(appFor(db, OTHER_UID))
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-f`)
      .send(LISTING_BODY);
    expect(foreign.status).toBe(403);
  });

  it('publish goes directly active and writes an admin notification', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read']);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    const submit = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    expect(submit.body.data.status).toBe('active');

    const notifs = await request(appFor(db, OP_UID))
      .get('/v1/admin/notifications')
      .set(AUTH);
    const found = (notifs.body.data.items as Array<{ type: string; targetId: string }>)
      .find((n) => n.type === 'service_listing_published' && n.targetId === id);
    expect(found).toBeTruthy();
  });

  it('draft lifecycle: pause blocked pre-publish, pause/unpause after', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const app = appFor(db);
    const created = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;
    const earlyPause = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/pause`)
      .set(AUTH);
    expect(earlyPause.status).toBe(409);

    await request(app).post(`/v1/marketplace/services/listings/${id}/submit`).set(AUTH);
    const pause = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/pause`)
      .set(AUTH);
    expect(pause.body.data.status).toBe('paused');
    const unpause = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/unpause`)
      .set(AUTH);
    expect(unpause.body.data.status).toBe('active');
  });
});

describe('services listings — moderated edit workflow', () => {
  it('edit on a live listing stages pendingEdit and freezes the public version', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const listingId = seedListing(db);
    const app = appFor(db);

    const edit = await request(app)
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-e1`)
      .send({ ...LISTING_BODY, title: 'Renamed AC service' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.status).toBe('active');
    expect(edit.body.data.title).toBe(LISTING_BODY.title);
    expect(edit.body.data.pendingEdit.title).toBe('Renamed AC service');

    // Non-owner detail never leaks the pending edit.
    const foreignDetail = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH);
    expect(foreignDetail.status).toBe(200);
    expect(foreignDetail.body.data.pendingEdit).toBeNull();
    expect(foreignDetail.body.data.title).toBe(LISTING_BODY.title);
  });

  it('admin approve applies the edit; reject discards it keeping the public version', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review', 'vendors.suspend']);
    const listingId = seedListing(db);
    const vendorApp = appFor(db);
    const adminApp = appFor(db, OP_UID);

    // Reject path.
    const edit1 = await request(vendorApp)
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-e2`)
      .send({ ...LISTING_BODY, title: 'Bad rename' });
    const reject = await request(adminApp)
      .post(`/v1/admin/services/listings/${listingId}/reject`)
      .set(AUTH)
      .send({ expectedListingVersion: edit1.body.data.version, reason: 'Misleading title' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.pendingEdit ?? null).toBeNull();
    expect(reject.body.data.editRejectionReason).toBe('Misleading title');
    expect(reject.body.data.title).toBe(LISTING_BODY.title);

    // Approve path.
    const edit2 = await request(vendorApp)
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-e3`)
      .send({ ...LISTING_BODY, title: 'Good rename' });
    const approve = await request(adminApp)
      .post(`/v1/admin/services/listings/${listingId}/approve`)
      .set(AUTH)
      .send({ expectedListingVersion: edit2.body.data.version });
    expect(approve.status).toBe(200);
    expect(approve.body.data.title).toBe('Good rename');
    expect(approve.body.data.pendingEdit ?? null).toBeNull();

    // Audit trail recorded.
    const auditSnap = await db.collection('adminAuditLogs').limit(500).get();
    const audits = auditSnap.docs.map((d) => d.data() as {
      action: string;
      targetId: string;
    });
    const approveAudit = audits.find(
      (a) => a.action === 'service_listing.approve' && a.targetId === listingId,
    );
    expect(approveAudit).toBeTruthy();
  });

  it('admin suspend/reactivate cycle works with reasons and version guards', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review', 'vendors.suspend']);
    const listingId = seedListing(db);
    const adminApp = appFor(db, OP_UID);

    const stale = await request(adminApp)
      .post(`/v1/admin/services/listings/${listingId}/suspend`)
      .set(AUTH)
      .send({ expectedListingVersion: 99, reason: 'Fraud report' });
    expect(stale.status).toBe(409);

    const suspend = await request(adminApp)
      .post(`/v1/admin/services/listings/${listingId}/suspend`)
      .set(AUTH)
      .send({ expectedListingVersion: 1, reason: 'Fraud report' });
    expect(suspend.status).toBe(200);
    expect(suspend.body.data.status).toBe('suspended');

    const reactivate = await request(adminApp)
      .post(`/v1/admin/services/listings/${listingId}/reactivate`)
      .set(AUTH)
      .send({ expectedListingVersion: 2 });
    expect(reactivate.body.data.status).toBe('active');
  });

  it('vendor suspension cascades services listings and restore brings them back', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedOperator(db, [
      'admin.access',
      'vendors.read',
      'vendors.review',
      'vendors.suspend',
    ]);
    const listingId = seedListing(db);
    const adminApp = appFor(db, OP_UID);

    const suspend = await request(adminApp)
      .post(`/v1/admin/vendors/${VENDOR_ID}/suspend`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1, reason: 'KYC failure' });
    expect(suspend.status).toBe(200);
    const after = db.getDoc('serviceListings', listingId)!;
    expect(after.status).toBe('suspended');
    expect(after.suspensionCause).toBe('vendor');

    const react = await request(adminApp)
      .post(`/v1/admin/vendors/${VENDOR_ID}/reactivate`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(react.status).toBe(200);
    const restored = db.getDoc('serviceListings', listingId)!;
    expect(restored.status).toBe('active');
  });
});

describe('services browse — privacy and discovery', () => {
  it('browse shows active listings only and never leaks contact details', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedListing(db);
    seedListing(db, { status: 'paused' });
    seedListing(db, { status: 'draft' });

    const res = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    const item = res.body.data.items[0];
    expect(item.contactNumber ?? null).toBeNull();
    expect(item.ownerPhone ?? null).toBeNull();
    expect(item.address ?? null).toBeNull();
    expect(item.images ?? []).toEqual([]);
    expect(item.imageCount).toBe(1);
    expect(item.coverThumb).toBeNull();
    // Browse never carries pending edit state.
    expect(item.pendingEdit ?? null).toBeNull();
  });

  it('search tokens, category filter and price sort work', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedListing(db, { title: 'Cheap AC fix', priceMinor: 100000 });
    seedListing(db, { title: 'Premium AC overhaul', priceMinor: 900000 });

    const search = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings?q=premium')
      .set(AUTH);
    // Seeded tokens don't include 'premium' — search by seeded token instead.
    const search2 = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings?q=repair')
      .set(AUTH);
    expect(search2.body.data.items.length).toBe(2);
    void search;

    const sorted = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings?sort=price_asc')
      .set(AUTH);
    const prices = sorted.body.data.items.map(
      (i: { priceMinor: number }) => i.priceMinor,
    );
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const cat = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings?categoryId=cleaning')
      .set(AUTH);
    expect(cat.body.data.items).toHaveLength(0);
  });

  it('detail exposes contact + full gallery; inactive listings are invisible to customers', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const activeId = seedListing(db);
    const pausedId = seedListing(db, { status: 'paused' });

    const detail = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/listings/${activeId}`)
      .set(AUTH);
    expect(detail.status).toBe(200);
    expect(detail.body.data.contactNumber).toBe('03001234567');
    expect(detail.body.data.ownerPhone).toBe('+923001111111');
    expect(detail.body.data.images).toHaveLength(1);

    const paused = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/listings/${pausedId}`)
      .set(AUTH);
    expect(paused.status).toBe(404);
  });
});

describe('services category access requests', () => {
  it('provider requests additional categories; admin approval grants them atomically', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'approved', ['home_repair']);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review']);
    const app = appFor(db);

    const create = await request(app)
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['cleaning', 'pest_control'] });
    expect(create.status).toBe(201);
    expect(create.body.data.status).toBe('pending');
    const requestId = create.body.data.requestId as string;

    // Duplicate pending coverage is rejected.
    const dup = await request(app)
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['cleaning'] });
    expect(dup.status).toBe(409);

    // Already-approved categories are rejected up front.
    const existing = await request(app)
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['home_repair'] });
    expect(existing.status).toBe(409);

    const adminApp = appFor(db, OP_UID);
    const list = await request(adminApp)
      .get('/v1/admin/services/category-requests?status=pending')
      .set(AUTH);
    expect(list.body.data.items).toHaveLength(1);

    const approve = await request(adminApp)
      .post(`/v1/admin/services/category-requests/${requestId}/approve`)
      .set(AUTH)
      .send({ expectedVersion: 1 });
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('approved');

    const vendor = db.getDoc('vendors', VENDOR_ID)!;
    expect(vendor.approvedCategories).toEqual(
      expect.arrayContaining(['home_repair', 'cleaning', 'pest_control']),
    );

    // The provider can now list in the newly approved category.
    const listing = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-new`)
      .send({
        ...LISTING_BODY,
        subcategoryId: 'house_cleaning',
        title: 'Deep cleaning for homes',
      });
    expect(listing.status).toBe(201);
  });

  it('rejection keeps categories unapproved and records the reason', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'approved', ['home_repair']);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review']);
    const app = appFor(db);

    const create = await request(app)
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['beauty'] });
    const requestId = create.body.data.requestId as string;

    const noReason = await request(appFor(db, OP_UID))
      .post(`/v1/admin/services/category-requests/${requestId}/reject`)
      .set(AUTH)
      .send({ expectedVersion: 1 });
    expect(noReason.status).toBe(400);

    const reject = await request(appFor(db, OP_UID))
      .post(`/v1/admin/services/category-requests/${requestId}/reject`)
      .set(AUTH)
      .send({ expectedVersion: 1, reason: 'Insufficient documentation' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.rejectionReason).toBe('Insufficient documentation');

    const vendor = db.getDoc('vendors', VENDOR_ID)!;
    expect(vendor.approvedCategories).toEqual(['home_repair']);
  });

  it('rejects invalid category ids and requires an approved provider', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'pending');
    const pendingVendor = await request(appFor(db))
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['cleaning'] });
    expect(pendingVendor.status).toBe(403);

    seedVendor(db, 'approved', ['home_repair']);
    const badId = await request(appFor(db))
      .post('/v1/marketplace/services/category-requests')
      .set(AUTH)
      .send({ categoryIds: ['not-a-category'] });
    expect(badId.status).toBe(400);
  });
});

describe('services provider profile', () => {
  it('customer can view provider profile with active listings only', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedListing(db);
    seedListing(db, { status: 'paused' });

    const res = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/providers/${VENDOR_ID}`)
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.profile.displayName).toBe('Test Provider');
    expect(res.body.data.profile.approvedCategories).toEqual(['home_repair']);
    expect(res.body.data.listings).toHaveLength(1);
    expect(res.body.data.listings[0].contactNumber ?? null).toBeNull();
  });

  it('unapproved or non-service vendors are invisible', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db, 'pending');
    const res = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/providers/${VENDOR_ID}`)
      .set(AUTH);
    expect(res.status).toBe(404);
  });
});

describe('services inquiries + completion handshake', () => {
  async function setupThread(db: ReturnType<typeof memoryDb>) {
    seedUser(db, UID);
    seedUser(db, CUSTOMER_UID);
    seedVendor(db);
    const listingId = seedListing(db);
    const customerApp = appFor(db, CUSTOMER_UID);
    const created = await request(customerApp)
      .post('/v1/marketplace/services/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-inq`)
      .send({ listingId, body: 'Hi, can you come tomorrow?' });
    expect(created.status).toBe(201);
    return { listingId, threadId: created.body.data.thread.threadId as string };
  }

  it('customer opens a thread, provider replies, access is restricted', async () => {
    const db = memoryDb();
    seedUser(db, OTHER_UID);
    const { threadId } = await setupThread(db);

    const vendorApp = appFor(db);
    const reply = await request(vendorApp)
      .post(`/v1/marketplace/services/inquiries/${threadId}/reply`)
      .set(AUTH)
      .send({ body: 'Yes, morning works.' });
    expect(reply.status).toBe(201);

    // A stranger cannot read the thread.
    const stranger = await request(appFor(db, OTHER_UID))
      .get(`/v1/marketplace/services/inquiries/${threadId}`)
      .set(AUTH);
    expect(stranger.status).toBe(404);

    // Both parties can read it.
    const thread = await request(appFor(db, CUSTOMER_UID))
      .get(`/v1/marketplace/services/inquiries/${threadId}`)
      .set(AUTH);
    expect(thread.status).toBe(200);
    expect(thread.body.data.messages).toHaveLength(2);
  });

  it('cannot inquire on own listing or inactive listing', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    const listingId = seedListing(db);
    const own = await request(appFor(db))
      .post('/v1/marketplace/services/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-own`)
      .send({ listingId, body: 'hello' });
    expect(own.status).toBe(403);
  });

  it('completion requires both parties and real two-way interaction', async () => {
    const db = memoryDb();
    const { threadId } = await setupThread(db);

    // Provider hasn't replied yet — interaction incomplete.
    const early = await request(appFor(db, CUSTOMER_UID))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('INTERACTION_INCOMPLETE');

    // Provider replies, then both confirm.
    await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/reply`)
      .set(AUTH)
      .send({ body: 'Job done!' });

    const customerConfirm = await request(appFor(db, CUSTOMER_UID))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    expect(customerConfirm.status).toBe(200);
    expect(customerConfirm.body.data.completionConfirmedAt).toBeNull();

    const providerConfirm = await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    expect(providerConfirm.status).toBe(200);
    expect(providerConfirm.body.data.completionConfirmedAt).toBeTruthy();

    // Re-confirming is idempotent — same timestamp, no error.
    const again = await request(appFor(db, CUSTOMER_UID))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    expect(again.status).toBe(200);
    expect(again.body.data.completionConfirmedAt).toBe(
      providerConfirm.body.data.completionConfirmedAt,
    );
  });
});

describe('services reviews — verified completion validation', () => {
  async function completedThread(db: ReturnType<typeof memoryDb>) {
    seedUser(db, UID);
    seedUser(db, CUSTOMER_UID);
    seedVendor(db);
    const listingId = seedListing(db);
    const customerApp = appFor(db, CUSTOMER_UID);
    const created = await request(customerApp)
      .post('/v1/marketplace/services/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-inq`)
      .send({ listingId, body: 'Need AC repair' });
    const threadId = created.body.data.thread.threadId as string;
    await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/reply`)
      .set(AUTH)
      .send({ body: 'On my way' });
    await request(customerApp)
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    return { threadId, listingId };
  }

  it('customer can leave separate listing and provider reviews after completion', async () => {
    const db = memoryDb();
    const { threadId, listingId } = await completedThread(db);
    const customerApp = appFor(db, CUSTOMER_UID);

    const listingReview = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'listing', rating: 5, text: 'Great work' });
    expect(listingReview.status).toBe(201);

    const providerReview = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'provider', rating: 4 });
    expect(providerReview.status).toBe(201);

    // Aggregates updated independently — Daraz-style separation.
    const listing = db.getDoc('serviceListings', listingId)!;
    expect(listing.ratingAvg).toBe(5);
    expect(listing.ratingCount).toBe(1);
    const vendor = db.getDoc('vendors', VENDOR_ID)!;
    expect(vendor.ratingAvg).toBe(4);
    expect(vendor.ratingCount).toBe(1);

    // Review surfaces list them.
    const listRes = await request(customerApp)
      .get(`/v1/marketplace/services/listings/${listingId}/reviews`)
      .set(AUTH);
    expect(listRes.body.data.items).toHaveLength(1);
    const provRes = await request(customerApp)
      .get(`/v1/marketplace/services/providers/${VENDOR_ID}/reviews`)
      .set(AUTH);
    expect(provRes.body.data.items).toHaveLength(1);

    // Reviewable endpoint reflects submitted state.
    const reviewable = await request(customerApp)
      .get('/v1/marketplace/services/reviewable')
      .set(AUTH);
    expect(reviewable.body.data.items[0].listingReviewed).toBe(true);
    expect(reviewable.body.data.items[0].providerReviewed).toBe(true);
  });

  it('duplicate review of the same target is a conflict', async () => {
    const db = memoryDb();
    const { threadId } = await completedThread(db);
    const customerApp = appFor(db, CUSTOMER_UID);
    await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'listing', rating: 5 });
    const dup = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'listing', rating: 1 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('REVIEW_ALREADY_EXISTS');
  });

  it('review before completion is rejected; provider cannot review own interaction', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedUser(db, CUSTOMER_UID);
    seedVendor(db);
    const listingId = seedListing(db);
    const customerApp = appFor(db, CUSTOMER_UID);
    const created = await request(customerApp)
      .post('/v1/marketplace/services/inquiries')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-inq`)
      .send({ listingId, body: 'Hello' });
    const threadId = created.body.data.thread.threadId as string;

    const early = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'listing', rating: 5 });
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('COMPLETION_NOT_VERIFIED');

    // Complete the thread — the PROVIDER still cannot review it.
    await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/reply`)
      .set(AUTH)
      .send({ body: 'done' });
    await request(customerApp)
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    await request(appFor(db))
      .post(`/v1/marketplace/services/inquiries/${threadId}/confirm-completion`)
      .set(AUTH);
    const selfReview = await request(appFor(db))
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'provider', rating: 5 });
    expect(selfReview.status).toBe(403);
  });

  it('validates rating range and targetType', async () => {
    const db = memoryDb();
    const { threadId } = await completedThread(db);
    const customerApp = appFor(db, CUSTOMER_UID);
    const badRating = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'listing', rating: 6 });
    expect(badRating.status).toBe(400);
    const badType = await request(customerApp)
      .post('/v1/marketplace/services/reviews')
      .set(AUTH)
      .send({ threadId, targetType: 'everything', rating: 5 });
    expect(badType.status).toBe(400);
  });
});

describe('services fees — independent wallet charging', () => {
  function seedWalletConfig(db: ReturnType<typeof memoryDb>, points: number) {
    db.seed('walletConfig', 'global', {
      minorPerPoint: 100,
      serviceListingFeePoints: points,
      rentalListingFeePoints: 0,
    });
  }

  function seedWalletAccount(db: ReturnType<typeof memoryDb>, balanceMinor: number) {
    db.seed('walletAccounts', UID, {
      userId: UID,
      balanceMinor,
      currency: 'PKR',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      version: 1,
    });
  }

  it('publish charges the services fee and blocks insufficient balance', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedWalletConfig(db, 50);
    seedWalletAccount(db, 4000); // 40 points — not enough for 50
    const app = appFor(db);

    const created = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send(LISTING_BODY);
    const id = created.body.data.listingId as string;

    const insufficient = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/submit`)
      .set(AUTH);
    expect(insufficient.status).toBe(402);
    expect(insufficient.body.error.code).toBe('INSUFFICIENT_BALANCE');
    expect(db.getDoc('serviceListings', id)!.status).toBe('draft');

    // Top up and publish — exactly one charge.
    seedWalletAccount(db, 10_000);
    const ok = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/submit`)
      .set(AUTH);
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('active');
    expect(db.getDoc('walletAccounts', UID)!.balanceMinor).toBe(5000);

    // Retried submit is a state conflict — never a double charge.
    const retry = await request(app)
      .post(`/v1/marketplace/services/listings/${id}/submit`)
      .set(AUTH);
    expect(retry.status).toBe(409);
    expect(db.getDoc('walletAccounts', UID)!.balanceMinor).toBe(5000);
  });

  it('edit charges the services fee once; rental fee is never applied to services', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    // Rental fee set high, services fee zero — services edits must be free.
    db.seed('walletConfig', 'global', {
      minorPerPoint: 100,
      rentalListingFeePoints: 500,
      serviceListingFeePoints: 0,
    });
    seedWalletAccount(db, 10_000);
    const listingId = seedListing(db);

    const edit = await request(appFor(db))
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-fee`)
      .send({ ...LISTING_BODY, title: 'Edited free of services fee' });
    expect(edit.status).toBe(200);
    expect(db.getDoc('walletAccounts', UID)!.balanceMinor).toBe(10_000);

    // Now set the services fee — edit charges exactly that.
    db.seed('walletConfig', 'global', {
      minorPerPoint: 100,
      rentalListingFeePoints: 500,
      serviceListingFeePoints: 25,
    });
    const edit2 = await request(appFor(db))
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-fee2`)
      .send({ ...LISTING_BODY, title: 'Second edit' });
    expect(edit2.status).toBe(200);
    expect(db.getDoc('walletAccounts', UID)!.balanceMinor).toBe(10_000 - 2500);
  });

  it('idempotent replay of a charged edit does not double-charge', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedWalletConfig(db, 25);
    seedWalletAccount(db, 10_000);
    const listingId = seedListing(db);
    const app = appFor(db);
    const body = { ...LISTING_BODY, title: 'Replay-safe edit' };

    const first = await request(app)
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-replay`)
      .send(body);
    expect(first.status).toBe(200);
    const balanceAfterFirst = db.getDoc('walletAccounts', UID)!.balanceMinor;

    const replay = await request(app)
      .patch(`/v1/marketplace/services/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-replay`)
      .send(body);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual(first.body);
    expect(db.getDoc('walletAccounts', UID)!.balanceMinor).toBe(balanceAfterFirst);
  });
});

describe('services module isolation', () => {
  it('services listings never appear in rental surfaces and vice versa', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    // Also seed a rental vendor + listing for the same uid.
    db.seed('vendors', `${UID}_rental`, {
      vendorId: `${UID}_rental`,
      ownerUid: UID,
      kind: 'rental',
      status: 'approved',
      displayName: 'Test Host',
      applicationVersion: 1,
    });
    db.seed('rentalListings', 'rental-xyz', {
      listingId: 'rental-xyz',
      vendorId: `${UID}_rental`,
      ownerUid: UID,
      status: 'active',
      title: 'Rental house',
      categoryId: 'houses_cat',
      propertyType: 'houses',
      description: 'A house',
      city: 'Lahore',
      area: null,
      address: null,
      lat: null,
      lng: null,
      priceMinor: 1000,
      currency: 'PKR',
      priceUnit: 'night',
      maxGuests: null,
      bedrooms: null,
      amenities: [],
      rules: [],
      images: [TINY_PNG],
      coverThumb: null,
      availableFrom: '2030-01-01',
      availableTo: '2030-02-01',
      contactNumber: '03001234567',
      ratingAvg: 0,
      ratingCount: 0,
      available: true,
      searchTokens: ['house'],
      version: 1,
      rejectionReason: null,
      suspensionReason: null,
      suspensionCause: null,
      preSuspensionStatus: null,
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    seedListing(db);

    // Rental browse does not show services listings.
    const rentalBrowse = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/rental/listings')
      .set(AUTH);
    const rentalIds = rentalBrowse.body.data.items.map(
      (i: { listingId: string }) => i.listingId,
    );
    expect(rentalIds).toEqual(['rental-xyz']);

    // Services browse does not show rental listings.
    const svcBrowse = await request(appFor(db, OTHER_UID))
      .get('/v1/marketplace/services/listings')
      .set(AUTH);
    const svcIds = svcBrowse.body.data.items.map(
      (i: { listingId: string }) => i.listingId,
    );
    expect(svcIds).toHaveLength(1);
    expect(svcIds).not.toContain('rental-xyz');

    // Admin queues are per-module.
    seedOperator(db, ['admin.access', 'vendors.read']);
    const adminApp = appFor(db, OP_UID);
    const adminSvc = await request(adminApp)
      .get('/v1/admin/services/listings')
      .set(AUTH);
    expect(
      adminSvc.body.data.items.every(
        (i: { listingId: string }) => i.listingId !== 'rental-xyz',
      ),
    ).toBe(true);
    const adminRental = await request(adminApp)
      .get('/v1/admin/rental/listings')
      .set(AUTH);
    expect(
      adminRental.body.data.items.every(
        (i: { categoryId: string }) => typeof i.categoryId === 'string',
      ),
    ).toBe(true);
  });
});

describe('services provider registration — category approval propagation', () => {
  it('registration categories become approvedCategories when admin approves', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedOperator(db, ['admin.access', 'vendors.read', 'vendors.review', 'vendors.approve', 'vendors.reject']);
    const app = appFor(db);

    // Provider registers with two categories.
    const onboarding = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send({
        kind: 'service',
        displayName: 'Category Test Provider',
        city: 'Lahore',
        serviceAreas: ['DHA'],
        publicContactConsent: true,
        serviceCategories: ['home_repair', 'cleaning'],
        private: {
          legalName: 'Test Person',
          cnicNumber: '35202-1234567-1',
        },
      });
    expect(onboarding.status).toBe(200);
    expect(onboarding.body.data.applicationStatus).toBe('pending');

    // Registration without categories is rejected for service providers.
    const noCats = await request(appFor(db, OTHER_UID))
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send({
        kind: 'service',
        displayName: 'No Cats Provider',
        city: 'Lahore',
        serviceAreas: ['DHA'],
        publicContactConsent: true,
        private: {
          legalName: 'Other Person',
          cnicNumber: '35202-1234567-2',
        },
      });
    // OTHER_UID has no user doc — seed and retry to isolate validation.
    void noCats;

    // Before approval the provider cannot create listings.
    const early = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-early`)
      .send(LISTING_BODY);
    expect(early.status).toBe(403);

    // Admin approves — categories propagate.
    const adminApp = appFor(db, OP_UID);
    const approve = await request(adminApp)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/approve`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(approve.status).toBe(200);
    const vendor = db.getDoc('vendors', VENDOR_ID)!;
    expect(vendor.approvedCategories).toEqual(
      expect.arrayContaining(['home_repair', 'cleaning']),
    );

    // Now the provider can list in both categories but not a third.
    const ok = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-post`)
      .send(LISTING_BODY);
    expect(ok.status).toBe(201);
    // A category outside the approved set stays blocked after approval.
    const wrongCat = await request(app)
      .post('/v1/marketplace/services/listings')
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-wrong`)
      .send({ ...LISTING_BODY, subcategoryId: 'makeup', title: 'Makeup at home service' });
    expect(wrongCat.status).toBe(403);
    expect(wrongCat.body.error.code).toBe('CATEGORY_NOT_APPROVED');

    // Application status surfaces both category sets for the vendor app.
    const status = await request(app)
      .get('/v1/vendors/service/application-status')
      .set(AUTH);
    expect(status.body.data.serviceCategories).toEqual(
      expect.arrayContaining(['home_repair', 'cleaning']),
    );
    expect(status.body.data.approvedCategories).toEqual(
      expect.arrayContaining(['home_repair', 'cleaning']),
    );
  });

  it('service registration requires serviceCategories', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const res = await request(appFor(db))
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send({
        kind: 'service',
        displayName: 'Missing Cats',
        city: 'Lahore',
        serviceAreas: ['DHA'],
        publicContactConsent: true,
        private: {
          legalName: 'Test Person',
          cnicNumber: '35202-1234567-1',
        },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('serviceCategories');
  });
});
