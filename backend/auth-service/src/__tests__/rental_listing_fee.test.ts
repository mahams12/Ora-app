import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

// Rental listing publish/edit fee — flat per-operation wallet deduction
// configured via walletConfig/global.rentalListingFeePoints. Covers the
// acceptance matrix: sufficient/insufficient balance, exact deduction,
// duplicate/concurrent retry safety, no-charge-on-failure, ledger history,
// admin config propagation, and approve-once behavior staying intact.

const UID = 'host-uid-1';
const OP_UID = 'op-uid-1';

const AUTH = { Authorization: 'Bearer test-token' };
const IDEM = 'fee-test-idem-key-001';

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
  priceMinor: 2500000,
  priceUnit: 'night',
};

const FEE_POINTS = 50;
const MINOR_PER_POINT = 100;
const FEE_MINOR = FEE_POINTS * MINOR_PER_POINT; // 5_000

function seedUser(db: ReturnType<typeof memoryDb>, uid: string) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923001111111',
    displayName: uid,
    role: 'passenger',
    isActive: true,
    banned: false,
    vendorApplications: { rental: { status: 'approved' } },
  });
}

function seedVendor(db: ReturnType<typeof memoryDb>, uid = UID) {
  db.seed('vendors', `${uid}_rental`, {
    vendorId: `${uid}_rental`,
    ownerUid: uid,
    kind: 'rental',
    status: 'approved',
    displayName: 'Test Host',
    businessName: 'Test Properties',
    city: 'Lahore',
    applicationVersion: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
}

function seedFee(db: ReturnType<typeof memoryDb>, feePoints = FEE_POINTS) {
  db.seed('walletConfig', 'global', {
    rentalListingFeePoints: feePoints,
    minorPerPoint: MINOR_PER_POINT,
  });
}

function seedBalance(db: ReturnType<typeof memoryDb>, balanceMinor: number, uid = UID) {
  db.seed('walletAccounts', uid, {
    userId: uid,
    balanceMinor,
    currency: 'PKR',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  });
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

function authFor(uid: string, fresh = true) {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid,
      phone_number: '+923001111111',
      auth_time: fresh ? Math.floor(Date.now() / 1000) : 1_000_000,
    }),
  } as never;
}

function appFor(
  db: ReturnType<typeof memoryDb>,
  uid = UID,
  fresh = true,
) {
  return createApp({
    auth: authFor(uid, fresh),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

function balanceOf(db: ReturnType<typeof memoryDb>, uid = UID): number {
  return Number(db.getDoc('walletAccounts', uid)?.balanceMinor ?? 0);
}

function ledgerEntries(db: ReturnType<typeof memoryDb>) {
  return [...db.store.entries()]
    .filter(([k]) => k.startsWith('walletLedgerEntries/'))
    .map(([, v]) => v as Record<string, unknown>);
}

function auditEntries(db: ReturnType<typeof memoryDb>) {
  return [...db.store.entries()]
    .filter(([k]) => k.startsWith('adminAuditLogs/'))
    .map(([, v]) => v as Record<string, unknown>);
}

async function createDraft(
  app: ReturnType<typeof appFor>,
  key = IDEM,
): Promise<string> {
  const res = await request(app)
    .post('/v1/marketplace/rental/listings')
    .set(AUTH)
    .set('Idempotency-Key', key)
    .send(LISTING_BODY);
  expect(res.status).toBe(201);
  return res.body.data.listingId as string;
}

describe('rental listing fee — publish', () => {
  it('deducts the exact configured fee on publish with sufficient balance', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000); // 200 pts
    const app = appFor(db);

    const listingId = await createDraft(app);
    // Draft creation itself is free — only publish/edit charge.
    expect(balanceOf(db)).toBe(20_000);
    expect(ledgerEntries(db)).toHaveLength(0);

    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    expect(submit.body.data.status).toBe('active');

    expect(balanceOf(db)).toBe(20_000 - FEE_MINOR);
    const entries = ledgerEntries(db);
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry.type).toBe('COMMISSION_DEBIT');
    expect(entry.sourceType).toBe('listing');
    expect(entry.sourceId).toBe(listingId);
    expect(entry.userId).toBe(UID);
    expect(entry.pointsDelta).toBe(-FEE_POINTS);
    expect(entry.amountMinor).toBe(-FEE_MINOR);
    expect(entry.balanceAfterMinor).toBe(20_000 - FEE_MINOR);
    expect(entry.description).toContain('publish');
    expect(typeof entry.createdAt).toBe('string');
    expect(entry.entryId).toContain(listingId);
  });

  it('rejects publish with insufficient balance and changes nothing', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, FEE_MINOR - 100); // 1 point short
    const app = appFor(db);

    const listingId = await createDraft(app);
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);

    expect(submit.status).toBe(402);
    expect(submit.body.error.code).toBe('INSUFFICIENT_BALANCE');
    expect(submit.body.error.message).toContain("don't have enough balance");
    expect(submit.body.error.details.requiredFeePoints).toBe(FEE_POINTS);
    expect(submit.body.error.details.requiredFeeMinor).toBe(FEE_MINOR);
    expect(submit.body.error.details.balanceMinor).toBe(FEE_MINOR - 100);

    // Listing untouched: still draft, no ledger entry, balance unchanged.
    const doc = db.getDoc('rentalListings', listingId)!;
    expect(doc.status).toBe('draft');
    expect(ledgerEntries(db)).toHaveLength(0);
    expect(balanceOf(db)).toBe(FEE_MINOR - 100);
  });

  it('succeeds when balance exactly equals the fee — never negative', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, FEE_MINOR);
    const app = appFor(db);

    const listingId = await createDraft(app);
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    expect(balanceOf(db)).toBe(0);
    expect(balanceOf(db)).toBeGreaterThanOrEqual(0);
  });

  it('a repeated submit cannot double-charge (state machine guard)', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await createDraft(app);
    const first = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(first.status).toBe(200);

    const retry = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(retry.status).toBe(409);
    expect(balanceOf(db)).toBe(20_000 - FEE_MINOR);
    expect(ledgerEntries(db)).toHaveLength(1);
  });

  it('concurrent publish attempts charge exactly once', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await createDraft(app);
    const [a, b] = await Promise.all([
      request(app)
        .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
        .set(AUTH),
      request(app)
        .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
        .set(AUTH),
    ]);
    const statuses = [a.status, b.status].sort();
    // Exactly one wins the race; the other hits the state guard.
    expect(statuses).toEqual([200, 409]);
    expect(balanceOf(db)).toBe(20_000 - FEE_MINOR);
    expect(ledgerEntries(db)).toHaveLength(1);
  });
});

describe('rental listing fee — edit', () => {
  async function activeListing(
    db: ReturnType<typeof memoryDb>,
    app: ReturnType<typeof appFor>,
  ): Promise<string> {
    const listingId = await createDraft(app);
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    return listingId;
  }

  it('deducts the fee on every successful edit', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await activeListing(db, app);
    expect(balanceOf(db)).toBe(20_000 - FEE_MINOR);

    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-edit-1`)
      .send({ ...LISTING_BODY, title: 'Renamed house' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.status).toBe('active'); // approve-once intact
    expect(balanceOf(db)).toBe(20_000 - 2 * FEE_MINOR);
    expect(ledgerEntries(db)).toHaveLength(2);
  });

  it('rejects an edit with insufficient balance and changes nothing', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, FEE_MINOR); // exactly enough for publish, nothing left for edit
    const app = appFor(db);

    const listingId = await activeListing(db, app);
    expect(balanceOf(db)).toBe(0);

    const before = db.getDoc('rentalListings', listingId)!;
    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', `${IDEM}-edit-broke`)
      .send({ ...LISTING_BODY, title: 'Should never apply' });
    expect(edit.status).toBe(402);
    expect(edit.body.error.code).toBe('INSUFFICIENT_BALANCE');
    expect(edit.body.error.details.operation).toBe('edit');

    const after = db.getDoc('rentalListings', listingId)!;
    expect(after.title).toBe(before.title);
    expect(after.version).toBe(before.version);
    expect(ledgerEntries(db)).toHaveLength(1); // only the publish charge
  });

  it('replayed edit retries (same Idempotency-Key) charge once', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await activeListing(db, app);
    const key = `${IDEM}-doubletap`;
    const body = { ...LISTING_BODY, title: 'Double tap title' };

    const first = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(body);
    expect(first.status).toBe(200);

    // Double tap / network retry with the same key replays the response.
    const retry = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(body);
    expect(retry.status).toBe(200);
    expect(retry.body.data.version).toBe(first.body.data.version);

    expect(balanceOf(db)).toBe(20_000 - 2 * FEE_MINOR); // publish + one edit
    expect(ledgerEntries(db)).toHaveLength(2);
  });

  it('requires Idempotency-Key on edit', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await activeListing(db, app);
    const edit = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .send({ ...LISTING_BODY, title: 'No key' });
    expect(edit.status).toBe(400);
    expect(balanceOf(db)).toBe(20_000 - FEE_MINOR); // publish only
  });
});

describe('rental listing fee — failure safety', () => {
  it('failed validation never deducts', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const bad = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', IDEM)
      .send({ ...LISTING_BODY, contactNumber: '123' }); // invalid
    expect(bad.status).toBe(400);
    expect(balanceOf(db)).toBe(20_000);
    expect(ledgerEntries(db)).toHaveLength(0);
  });

  it('no fee when the fee is not configured (default 0)', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedBalance(db, 0); // no balance at all — publish must still work free
    const app = appFor(db);

    const listingId = await createDraft(app);
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    expect(submit.body.data.status).toBe('active');
    expect(ledgerEntries(db)).toHaveLength(0);
  });
});

describe('rental listing fee — idempotency failure recovery', () => {
  async function activeListing(
    app: ReturnType<typeof appFor>,
  ): Promise<string> {
    const listingId = await createDraft(app);
    const submit = await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    return listingId;
  }

  it('validation failure releases the key — same-key retry re-executes instead of 409 IN_FLIGHT', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const key = `${IDEM}-validation-retry`;
    const badBody = { ...LISTING_BODY, contactNumber: '123' };
    const first = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(badBody);
    expect(first.status).toBe(400);

    // Same key + same body retry must execute again (400), not be blocked
    // by a stale IN_FLIGHT record.
    const retry = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(badBody);
    expect(retry.status).toBe(400);
    expect(retry.body.error.code).toBe('VALIDATION_ERROR');
    expect(balanceOf(db)).toBe(20_000);
    expect(ledgerEntries(db)).toHaveLength(0);
  });

  it('business failure (insufficient balance) releases the key — retry succeeds after top-up and charges once', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, FEE_MINOR); // enough for publish only
    const app = appFor(db);

    const listingId = await activeListing(app);
    expect(balanceOf(db)).toBe(0);

    const key = `${IDEM}-broke-then-funded`;
    const body = { ...LISTING_BODY, title: 'Retry after funding' };
    const first = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(body);
    expect(first.status).toBe(402);

    // Vendor tops up out of band, then retries the exact same request.
    seedBalance(db, FEE_MINOR);
    const retry = await request(app)
      .patch(`/v1/marketplace/rental/listings/${listingId}`)
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(body);
    expect(retry.status).toBe(200);
    // Moderated edit: the fee is charged at submission while the proposed
    // content waits in pendingEdit — the public title only changes once an
    // admin approves.
    expect(retry.body.data.pendingEdit.title).toBe('Retry after funding');
    expect(balanceOf(db)).toBe(0); // exactly one edit charge
    // publish fee + exactly one edit fee — the failed attempt charged nothing.
    expect(ledgerEntries(db)).toHaveLength(2);
  });

  it('same key with a different body still returns 409 after a failure release', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const key = `${IDEM}-reuse-after-failure`;
    const first = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send({ ...LISTING_BODY, contactNumber: '123' });
    expect(first.status).toBe(400);

    const reuse = await request(app)
      .post('/v1/marketplace/rental/listings')
      .set(AUTH)
      .set('Idempotency-Key', key)
      .send(LISTING_BODY); // valid but DIFFERENT body
    expect(reuse.status).toBe(409);
    expect(reuse.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(balanceOf(db)).toBe(20_000);
    expect(ledgerEntries(db)).toHaveLength(0);
  });

  it('concurrent edits with the same key charge exactly once', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await activeListing(app);
    const key = `${IDEM}-concurrent-edit`;
    const body = { ...LISTING_BODY, title: 'Concurrent edit' };
    const [a, b] = await Promise.all([
      request(app)
        .patch(`/v1/marketplace/rental/listings/${listingId}`)
        .set(AUTH)
        .set('Idempotency-Key', key)
        .send(body),
      request(app)
        .patch(`/v1/marketplace/rental/listings/${listingId}`)
        .set(AUTH)
        .set('Idempotency-Key', key)
        .send(body),
    ]);
    // Both may return 200 only when one serves the stored replay — never
    // two independent executions.
    expect(balanceOf(db)).toBe(20_000 - 2 * FEE_MINOR); // publish + one edit
    expect(ledgerEntries(db)).toHaveLength(2);
    expect([a.status, b.status].every((s) => s === 200 || s === 409)).toBe(true);
  });
});

describe('idempotency lifecycle — unit safety', () => {
  it('non-domain and 5xx errors never release an IN_FLIGHT key', async () => {
    const { claimIdempotencyKey, hashRequest, releaseIdempotencyOnDefinitiveFailure } =
      await import('../http/idempotency');
    const { RideDomainError } = await import('../rides/types');
    const db = memoryDb();

    const body = { a: 1 };
    await claimIdempotencyKey(db as never, 'unit-key-1', hashRequest(body), UID);

    // Transient/internal error — must NOT release.
    await releaseIdempotencyOnDefinitiveFailure(
      db as never,
      'unit-key-1',
      new Error('firestore unavailable'),
    );
    await releaseIdempotencyOnDefinitiveFailure(
      db as never,
      'unit-key-1',
      new RideDomainError('INTERNAL', 500, 'boom'),
    );
    const rec = db.getDoc('idempotencyRecords', 'unit-key-1')!;
    expect(rec.status).toBe('IN_FLIGHT');

    // A fresh retry is still blocked while the original outcome is in doubt.
    await expect(
      claimIdempotencyKey(db as never, 'unit-key-1', hashRequest(body), UID),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_IN_FLIGHT' });
  });

  it('a 4xx domain error releases the key and the retry re-claims it exactly once', async () => {
    const { claimIdempotencyKey, hashRequest, releaseIdempotencyOnDefinitiveFailure } =
      await import('../http/idempotency');
    const { RideDomainError } = await import('../rides/types');
    const db = memoryDb();

    const body = { a: 1 };
    await claimIdempotencyKey(db as never, 'unit-key-2', hashRequest(body), UID);
    await releaseIdempotencyOnDefinitiveFailure(
      db as never,
      'unit-key-2',
      new RideDomainError('VALIDATION_ERROR', 400, 'bad input'),
    );
    expect(db.getDoc('idempotencyRecords', 'unit-key-2')!.status).toBe('FAILED');

    // First retry re-claims; a concurrent second retry is blocked.
    const replay = await claimIdempotencyKey(
      db as never,
      'unit-key-2',
      hashRequest(body),
      UID,
    );
    expect(replay).toBeNull(); // claimed — not a replay
    await expect(
      claimIdempotencyKey(db as never, 'unit-key-2', hashRequest(body), UID),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_IN_FLIGHT' });
  });

  it('failure marking never overwrites a completed record', async () => {
    const { claimIdempotencyKey, completeIdempotency, failIdempotency, hashRequest } =
      await import('../http/idempotency');
    const db = memoryDb();

    const body = { a: 1 };
    await claimIdempotencyKey(db as never, 'unit-key-3', hashRequest(body), UID);
    await completeIdempotency(db as never, 'unit-key-3', {
      httpStatus: 200,
      body: { data: 'done' },
    });
    await failIdempotency(db as never, 'unit-key-3', {
      httpStatus: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(db.getDoc('idempotencyRecords', 'unit-key-3')!.status).toBe('SUCCEEDED');

    // And the stored success still replays.
    const replay = await claimIdempotencyKey(
      db as never,
      'unit-key-3',
      hashRequest(body),
      UID,
    );
    expect(replay).toMatchObject({ httpStatus: 200 });
  });
});

describe('rental listing fee — wallet history + admin config', () => {
  it('ledger history surfaces the deduction to the vendor', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 20_000);
    const app = appFor(db);

    const listingId = await createDraft(app);
    await request(app)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);

    const txns = await request(app).get('/v1/wallet/transactions').set(AUTH);
    expect(txns.status).toBe(200);
    const entry = txns.body.entries.find(
      (e: Record<string, unknown>) => e.sourceType === 'listing',
    );
    expect(entry).toBeTruthy();
    expect(entry.userId).toBe(UID);
    expect(entry.sourceId).toBe(listingId);
    expect(entry.pointsDelta).toBe(-FEE_POINTS);
    expect(entry.description).toContain('publish');

    const wallet = await request(app).get('/v1/wallet').set(AUTH);
    expect(wallet.body.points).toBe((20_000 - FEE_MINOR) / MINOR_PER_POINT);
    expect(wallet.body.config.rentalListingFeePoints).toBe(FEE_POINTS);
  });

  it('admin reads and updates the fee; new amount applies to the next operation', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedVendor(db);
    seedFee(db);
    seedBalance(db, 100_000);
    seedOperator(db, ['admin.access', 'config.read', 'config.write']);

    // Vendor-facing app and admin app differ only in token resolution.
    const vendorApp = appFor(db, UID);
    const adminApp = appFor(db, OP_UID);

    const read = await request(adminApp).get('/v1/admin/wallet-config').set(AUTH);
    expect(read.status).toBe(200);
    expect(read.body.data.rentalListingFeePoints).toBe(FEE_POINTS);

    const update = await request(adminApp)
      .put('/v1/admin/wallet-config')
      .set(AUTH)
      .send({ rentalListingFeePoints: 120 });
    expect(update.status).toBe(200);
    expect(update.body.data.rentalListingFeePoints).toBe(120);

    const listingId = await createDraft(vendorApp);
    const submit = await request(vendorApp)
      .post(`/v1/marketplace/rental/listings/${listingId}/submit`)
      .set(AUTH);
    expect(submit.status).toBe(200);
    expect(balanceOf(db)).toBe(100_000 - 120 * MINOR_PER_POINT);

    // Audit log recorded the config change.
    const audit = auditEntries(db).find((a) => a.action === 'config.wallet.update');
    expect(audit).toBeTruthy();
    expect((audit!.newState as Record<string, unknown>).rentalListingFeePoints).toBe(120);
  });

  it('updates per-role commissionBps, merging over unset roles', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedOperator(db, ['admin.access', 'config.write', 'config.read']);
    const adminApp = appFor(db, OP_UID);

    const update = await request(adminApp)
      .put('/v1/admin/wallet-config')
      .set(AUTH)
      .send({ commissionBps: { driver: 1500, service: 750 } });
    expect(update.status).toBe(200);
    expect(update.body.data.commissionBps.driver).toBe(1500);
    expect(update.body.data.commissionBps.service).toBe(750);
    // Unset roles keep their configured/default values.
    expect(update.body.data.commissionBps.rental).toBe(1000);
    expect(update.body.data.commissionBps.cargo).toBe(1000);

    for (const bad of [{ driver: -1 }, { cargo: 10_001 }, 'flat', { driver: 1.5 }]) {
      const res = await request(adminApp)
        .put('/v1/admin/wallet-config')
        .set(AUTH)
        .send({ commissionBps: bad });
      expect(res.status).toBe(400);
    }
    // Empty commissionBps alone must not pass the "at least one key" gate.
    const empty = await request(adminApp)
      .put('/v1/admin/wallet-config')
      .set(AUTH)
      .send({ commissionBps: {} });
    expect(empty.status).toBe(400);
  });

  it('rejects invalid fee values and non-privileged callers', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedOperator(db, ['admin.access', 'config.write']);
    const adminApp = appFor(db, OP_UID);

    for (const bad of [-1, 1.5, 2_000_000, 'lots']) {
      const res = await request(adminApp)
        .put('/v1/admin/wallet-config')
        .set(AUTH)
        .send({ rentalListingFeePoints: bad });
      expect(res.status).toBe(400);
    }

    // A vendor without admin operator record cannot read the config.
    seedVendor(db);
    const vendorApp = appFor(db, UID);
    const denied = await request(vendorApp).get('/v1/admin/wallet-config').set(AUTH);
    expect([401, 403]).toContain(denied.status);
  });

  it('config write requires step-up authentication', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write']);
    const staleApp = appFor(db, OP_UID, false);
    const res = await request(staleApp)
      .put('/v1/admin/wallet-config')
      .set(AUTH)
      .send({ rentalListingFeePoints: 100 });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_REQUIRED');
  });
});
