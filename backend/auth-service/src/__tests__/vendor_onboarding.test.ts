import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

const UID = 'vendor-test-uid-1';
const VENDOR_ID = `${UID}_rental`;

const VALID_APPLICATION = {
  kind: 'rental',
  displayName: 'Test Host',
  businessName: 'Test Properties',
  city: 'Lahore',
  serviceAreas: ['DHA Phase 6', 'Gulberg'],
  publicContactConsent: true,
  private: {
    legalName: 'Test Passenger',
    cnicNumber: '35202-1234567-1',
    phone: '+923001234567',
  },
};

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
    isActive: true,
    banned: false,
    ...overrides,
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

function appFor(db: ReturnType<typeof memoryDb>, uid = UID) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

const AUTH = { Authorization: 'Bearer test-token' };

describe('vendor onboarding (D-02 vendors/{uid}_{kind})', () => {
  it('creates vendors + vendorPrivate docs and a status event', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      vendorId: VENDOR_ID,
      kind: 'rental',
      applicationStatus: 'pending',
      applicationVersion: 1,
      unchanged: false,
      nextAction: 'wait_for_review',
    });

    const vendor = db.getDoc('vendors', VENDOR_ID)!;
    expect(vendor.ownerUid).toBe(UID);
    expect(vendor.status).toBe('pending');
    expect(vendor.displayName).toBe('Test Host');
    expect(vendor.serviceAreas).toEqual(['DHA Phase 6', 'Gulberg']);
    // KYC fields never land on the public vendor doc.
    expect(vendor.legalName).toBeUndefined();
    expect(vendor.cnicNumber).toBeUndefined();

    const priv = db.getDoc('vendorPrivate', VENDOR_ID)!;
    expect(priv.legalName).toBe('Test Passenger');
    expect(priv.cnicNumber).toBe('3520212345671');
    expect(priv.cnicLast4).toBe('5671');

    // users.role is never touched (D-02).
    expect(db.getDoc('users', UID)!.role).toBe('passenger');
  });

  it('supports multiple kinds for one uid without touching users.role', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);

    for (const kind of ['rental', 'service', 'logistics']) {
      const res = await request(app)
        .post('/v1/vendors/onboarding')
        .set(AUTH)
        .send({
          ...VALID_APPLICATION,
          kind,
          // Services registrations must select categories — spec change.
          ...(kind === 'service'
            ? { serviceCategories: ['home_repair', 'cleaning'] }
            : {}),
        });
      expect(res.status).toBe(200);
      expect(res.body.data.vendorId).toBe(`${UID}_${kind}`);
    }
    expect(db.getDoc('vendors', `${UID}_rental`)).toBeDefined();
    expect(db.getDoc('vendors', `${UID}_service`)).toBeDefined();
    expect(db.getDoc('vendors', `${UID}_logistics`)).toBeDefined();
    expect(db.getDoc('users', UID)!.role).toBe('passenger');
  });

  it('resubmission while pending bumps applicationVersion and stays pending', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);

    await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);
    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(200);
    expect(res.body.data.applicationVersion).toBe(2);
    expect(res.body.data.applicationStatus).toBe('pending');
    expect(db.getDoc('vendors', VENDOR_ID)!.applicationVersion).toBe(2);
  });

  it('returns unchanged when the vendor is already approved', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    db.seed('vendors', VENDOR_ID, {
      vendorId: VENDOR_ID,
      ownerUid: UID,
      kind: 'rental',
      status: 'approved',
      applicationVersion: 3,
      displayName: 'Old Name',
    });
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(200);
    expect(res.body.data.unchanged).toBe(true);
    expect(res.body.data.applicationStatus).toBe('approved');
    expect(db.getDoc('vendors', VENDOR_ID)!.displayName).toBe('Old Name');
  });

  it('rejects resubmission when the vendor is suspended', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    db.seed('vendors', VENDOR_ID, {
      vendorId: VENDOR_ID,
      ownerUid: UID,
      kind: 'rental',
      status: 'suspended',
      applicationVersion: 1,
    });
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('VENDOR_SUSPENDED');
  });

  it('rejects onboarding for a banned account', async () => {
    const db = memoryDb();
    seedUser(db, UID, { banned: true });
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  it('rejects onboarding when the user profile does not exist', async () => {
    const db = memoryDb();
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it.each([
    [{ kind: 'yacht' }, 'kind'],
    [{ ...VALID_APPLICATION, serviceAreas: [] }, 'serviceAreas'],
    [
      { ...VALID_APPLICATION, publicContactConsent: false },
      'publicContactConsent',
    ],
    [
      {
        ...VALID_APPLICATION,
        private: { ...VALID_APPLICATION.private, cnicNumber: '123' },
      },
      'private.cnicNumber',
    ],
    [{ ...VALID_APPLICATION, private: {} }, 'private.legalName'],
  ])('rejects invalid body %o (%s)', async (body, field) => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);

    const res = await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain(field);
  });

  it('GET /v1/vendors/status lists all owned vendor roles', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);
    await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);
    await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send({ ...VALID_APPLICATION, kind: 'service', serviceCategories: ['home_repair'] });

    const res = await request(app).get('/v1/vendors/status').set(AUTH);
    expect(res.status).toBe(200);
    const kinds = res.body.data.vendorRoles.map(
      (r: { kind: string }) => r.kind,
    );
    expect(kinds.sort()).toEqual(['rental', 'service']);
  });

  it('GET /v1/vendors/:kind/application-status reports none before onboarding', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);

    const res = await request(app)
      .get('/v1/vendors/rental/application-status')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.applicationStatus).toBe('none');
    expect(res.body.data.nextAction).toBe('submit_application');
  });

  it('PATCH is rejected while pending and allowed when approved', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    const app = appFor(db);
    await request(app)
      .post('/v1/vendors/onboarding')
      .set(AUTH)
      .send(VALID_APPLICATION);

    const pending = await request(app)
      .patch('/v1/vendors/rental')
      .set(AUTH)
      .send({ displayName: 'New Name' });
    expect(pending.status).toBe(403);
    expect(pending.body.error.code).toBe('VENDOR_NOT_APPROVED');

    db.seed('vendors', VENDOR_ID, {
      ...db.getDoc('vendors', VENDOR_ID)!,
      status: 'approved',
    });
    const approved = await request(app)
      .patch('/v1/vendors/rental')
      .set(AUTH)
      .send({ displayName: 'New Name', serviceAreas: ['Bahria'] });
    expect(approved.status).toBe(200);
    expect(db.getDoc('vendors', VENDOR_ID)!.displayName).toBe('New Name');
    expect(db.getDoc('vendors', VENDOR_ID)!.serviceAreas).toEqual(['Bahria']);
  });

  it('PATCH rejects disallowed fields', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    db.seed('vendors', VENDOR_ID, {
      vendorId: VENDOR_ID,
      ownerUid: UID,
      kind: 'rental',
      status: 'approved',
      applicationVersion: 1,
    });
    const app = appFor(db);

    const res = await request(app)
      .patch('/v1/vendors/rental')
      .set(AUTH)
      .send({ kind: 'logistics', status: 'pending' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain('disallowed');
  });

  it('one uid cannot see another uid’s vendor status', async () => {
    const db = memoryDb();
    seedUser(db, UID);
    seedUser(db, 'other-uid');
    db.seed('vendors', VENDOR_ID, {
      vendorId: VENDOR_ID,
      ownerUid: UID,
      kind: 'rental',
      status: 'pending',
      applicationVersion: 1,
    });
    const app = appFor(db, 'other-uid');

    const res = await request(app)
      .get('/v1/vendors/rental/application-status')
      .set(AUTH);
    expect(res.status).toBe(200);
    // Different doc id ({other-uid}_rental) → none, not the owner's record.
    expect(res.body.data.vendorId).toBe('other-uid_rental');
    expect(res.body.data.applicationStatus).toBe('none');
  });
});
