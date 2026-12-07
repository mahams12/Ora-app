import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

function seedUser(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  overrides: Record<string, unknown> = {},
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923001111111',
    displayName: uid,
    role: 'passenger',
    driverStatus: 'none',
    isActive: true,
    banned: false,
    ...overrides,
  });
}

function approvedVendor(db: ReturnType<typeof memoryDb>, uid: string) {
  seedUser(db, uid, {
    vendorApplications: {
      service: { status: 'approved', submittedAt: '2025-01-01T00:00:00Z' },
    },
  });
}

function authFor(uid: string) {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid,
      phone_number: '+923001111111',
    }),
  } as never;
}

function appFor(db: ReturnType<typeof memoryDb>, uid: string) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

const PHOTO =
  'data:image/jpeg;base64,' + Buffer.alloc(90 * 1024, 7).toString('base64');
const THUMB =
  'data:image/jpeg;base64,' + Buffer.alloc(20 * 1024, 3).toString('base64');

const BODY = {
  type: 'service',
  categoryId: 'home_repair',
  subcategoryId: 'ac',
  title: 'AC repair & gas refill',
  description: 'Certified AC technician, all makes and models.',
  price: 2500,
  priceUnit: 'Per Visit',
  location: 'DHA Phase 5, Lahore',
  contactNumber: '+923001234567',
  details: { timing: '9am–9pm' },
  photos: [PHOTO, PHOTO],
  coverThumb: THUMB,
};

async function createListing(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  body: Record<string, unknown> = BODY,
  key = 'idem-key-001',
) {
  return request(appFor(db, uid))
    .post('/v1/vendor/listings')
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', key)
    .send(body);
}

describe('browse projection', () => {
  it('create stores coverThumb; browse strips photos but carries thumb + count', async () => {
    const db = memoryDb();
    approvedVendor(db, 'vendor1');
    const created = await createListing(db, 'vendor1');
    expect(created.status).toBe(201);
    expect(created.body.listing.coverThumb).toBe(THUMB);

    const browse = await request(appFor(db, 'customer'))
      .get('/v1/marketplace/listings?type=service')
      .set('Authorization', 'Bearer t');
    expect(browse.status).toBe(200);
    const item = browse.body.listings[0];
    expect(item.photos).toBeUndefined();
    expect(item.coverThumb).toBe(THUMB);
    expect(item.photoCount).toBe(2);
    // Browse payload per item is small even with 2 × 90KB photos stored.
    expect(JSON.stringify(item).length).toBeLessThan(40 * 1024);

    // Detail still returns the full photo set.
    const detail = await request(appFor(db, 'customer'))
      .get(`/v1/marketplace/listings/${item.listingId}`)
      .set('Authorization', 'Bearer t');
    expect(detail.status).toBe(200);
    expect(detail.body.listing.photos).toHaveLength(2);
  });

  it('legacy listings without coverThumb fall back to first photo as cover', async () => {
    const db = memoryDb();
    approvedVendor(db, 'vendor1');
    const noThumb = { ...BODY } as Record<string, unknown>;
    delete noThumb.coverThumb;
    const created = await createListing(db, 'vendor1', noThumb);
    expect(created.status).toBe(201);
    const browse = await request(appFor(db, 'customer'))
      .get('/v1/marketplace/listings?type=service')
      .set('Authorization', 'Bearer t');
    expect(browse.body.listings[0].coverThumb).toBe(PHOTO);
  });

  it('rejects oversized or non-image coverThumb', async () => {
    const db = memoryDb();
    approvedVendor(db, 'vendor1');
    const big = {
      ...BODY,
      coverThumb:
        'data:image/jpeg;base64,' + Buffer.alloc(64 * 1024, 1).toString('base64'),
    };
    const res = await createListing(db, 'vendor1', big);
    expect(res.status).toBe(400);
    const bad = { ...BODY, coverThumb: 'not-a-data-url' };
    const res2 = await createListing(db, 'vendor1', bad);
    expect(res2.status).toBe(400);
  });

  it('cursor pagination returns disjoint pages with nextCursor', async () => {
    const db = memoryDb();
    approvedVendor(db, 'vendor1');
    for (let i = 0; i < 3; i++) {
      const res = await createListing(db, 'vendor1', BODY, `idem-key-00${i}`);
      expect(res.status).toBe(201);
      // distinct publishedAt ordering — seed sleep-free by backdating
      const id = res.body.listing.listingId;
      const doc = await (db as never as {
        collection: (n: string) => {
          doc: (d: string) => {
            update: (v: Record<string, unknown>) => Promise<void>;
          };
        };
      })
        .collection('marketplaceListings')
        .doc(id)
        .update({ publishedAt: new Date(2025, 0, 10 + i).toISOString() });
      void doc;
    }
    const page1 = await request(appFor(db, 'customer'))
      .get('/v1/marketplace/listings?type=service&limit=2')
      .set('Authorization', 'Bearer t');
    expect(page1.status).toBe(200);
    expect(page1.body.listings).toHaveLength(2);
    expect(page1.body.nextCursor).toBeTruthy();
    const page2 = await request(appFor(db, 'customer'))
      .get(
        `/v1/marketplace/listings?type=service&limit=2&cursor=${encodeURIComponent(page1.body.nextCursor)}`,
      )
      .set('Authorization', 'Bearer t');
    expect(page2.status).toBe(200);
    expect(page2.body.listings).toHaveLength(1);
    const ids1 = page1.body.listings.map((l: { listingId: string }) => l.listingId);
    const ids2 = page2.body.listings.map((l: { listingId: string }) => l.listingId);
    expect(ids1.filter((id: string) => ids2.includes(id))).toHaveLength(0);
  });
});
