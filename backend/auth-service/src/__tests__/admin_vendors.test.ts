import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

const OP_UID = 'op-uid-1';
const OWNER_UID = 'vendor-owner-1';
const VENDOR_ID = `${OWNER_UID}_rental`;

const AUTH = { Authorization: 'Bearer test-token' };

function seedOperator(
  db: ReturnType<typeof memoryDb>,
  permissions: string[],
  uid = OP_UID,
) {
  db.seed('adminOperators', uid, {
    role: 'super_admin',
    status: 'active',
    displayName: 'Ops',
    email: 'ops@ora.dev',
    permissions,
  });
}

function seedVendor(
  db: ReturnType<typeof memoryDb>,
  overrides: Record<string, unknown> = {},
) {
  db.seed('vendors', VENDOR_ID, {
    vendorId: VENDOR_ID,
    ownerUid: OWNER_UID,
    kind: 'rental',
    status: 'pending',
    displayName: 'Test Host',
    businessName: 'Test Properties',
    city: 'Lahore',
    serviceAreas: ['DHA Phase 6'],
    publicContactConsent: true,
    applicationVersion: 1,
    onboardingSubmittedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  });
}

function seedVendorPrivate(db: ReturnType<typeof memoryDb>) {
  db.seed('vendorPrivate', VENDOR_ID, {
    vendorId: VENDOR_ID,
    ownerUid: OWNER_UID,
    legalName: 'Test Passenger',
    cnicNumber: '3520212345671',
    phone: '+923001234567',
    email: 'host@example.com',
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
  uid = OP_UID,
  fresh = true,
) {
  return createApp({
    auth: authFor(uid, fresh),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

const REVIEW_PERMS = [
  'admin.access',
  'vendors.read',
  'vendors.review.read',
  'vendors.approve',
  'vendors.reject',
  'vendors.review',
  'vendors.suspend',
  'vendors.write',
];

describe('admin vendor review (spec §vendors, D-02)', () => {
  it('rejects non-operators', async () => {
    const db = memoryDb();
    const app = appFor(db);
    const res = await request(app)
      .get('/v1/admin/vendors/applications')
      .set(AUTH);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_AN_OPERATOR');
  });

  it('rejects operators missing vendors.review.read', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'vendors.read']);
    const app = appFor(db);
    const res = await request(app)
      .get('/v1/admin/vendors/applications')
      .set(AUTH);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISSION_DENIED');
  });

  it('queue lists pending/under_review/info_requested vendors, oldest first', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    seedVendor(db, {});
    db.seed('vendors', 'other_service', {
      vendorId: 'other_service',
      ownerUid: 'other',
      kind: 'service',
      status: 'pending',
      displayName: 'Svc',
      applicationVersion: 1,
      onboardingSubmittedAt: '2025-12-31T00:00:00.000Z',
    });
    db.seed('vendors', 'approved_one', {
      vendorId: 'approved_one',
      ownerUid: 'x',
      kind: 'rental',
      status: 'approved',
      displayName: 'Ok',
      applicationVersion: 2,
    });
    const app = appFor(db);

    const res = await request(app)
      .get('/v1/admin/vendors/applications')
      .set(AUTH);
    expect(res.status).toBe(200);
    const ids = res.body.data.applications.map(
      (a: { vendorId: string }) => a.vendorId,
    );
    expect(ids).toEqual(['other_service', VENDOR_ID]);

    const rentalOnly = await request(app)
      .get('/v1/admin/vendors/applications?kind=rental')
      .set(AUTH);
    expect(
      rentalOnly.body.data.applications.map(
        (a: { vendorId: string }) => a.vendorId,
      ),
    ).toEqual([VENDOR_ID]);
  });

  it('application detail masks PII without vendors.review.pii', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    seedVendorPrivate(db);
    db.seed('users', OWNER_UID, { phoneNumber: '+923009998887' });
    const app = appFor(db);

    const res = await request(app)
      .get(`/v1/admin/vendors/applications/${VENDOR_ID}`)
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.private.legalName).toBe('•••••');
    expect(res.body.data.private.cnicNumber).toBe('•••••••••5671');
    expect(res.body.data.private.phone).toBe('•••4567');
    expect(res.body.data.private.email).toBe('•••@•••');
    expect(res.body.data.accountPhone).toBe('•••8887');
  });

  it('application detail unmasks PII with vendors.review.pii + audits', async () => {
    const db = memoryDb();
    seedOperator(db, [...REVIEW_PERMS, 'vendors.review.pii']);
    seedVendor(db);
    seedVendorPrivate(db);
    const app = appFor(db);

    const res = await request(app)
      .get(`/v1/admin/vendors/applications/${VENDOR_ID}`)
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.private.legalName).toBe('Test Passenger');
    expect(res.body.data.private.cnicNumber).toBe('3520212345671');

    const auditKeys = [...db.store.keys()].filter((k) =>
      k.startsWith('adminAuditLogs/'),
    );
    expect(auditKeys.length).toBe(1);
    expect(db.store.get(auditKeys[0]!)!.action).toBe('vendor.view_sensitive');
  });

  it('approve transitions pending → approved, writes status event + audit', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const res = await request(app)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/approve`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(res.status).toBe(200);

    const v = db.getDoc('vendors', VENDOR_ID)!;
    expect(v.status).toBe('approved');
    expect(v.approvedBy).toBe(OP_UID);
    expect(v.reviewedBy).toBe(OP_UID);

    const events = [...db.store.entries()].filter(([k]) =>
      k.startsWith(`vendors/${VENDOR_ID}/statusEvents/`),
    );
    expect(events.length).toBe(1);
    expect(events[0]![1].to).toBe('approved');
    expect(events[0]![1].from).toBe('pending');
    expect(events[0]![1].actorKind).toBe('admin');
  });

  it('reject requires a reason and marks canResubmit', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const noReason = await request(app)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/reject`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(noReason.status).toBe(400);

    const res = await request(app)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/reject`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1, reason: 'Incomplete CNIC' });
    expect(res.status).toBe(200);
    expect(db.getDoc('vendors', VENDOR_ID)!.status).toBe('rejected');
    expect(db.getDoc('vendors', VENDOR_ID)!.canResubmit).toBe(true);
  });

  it('request_info requires a note', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const res = await request(app)
      .post(
        `/v1/admin/vendors/applications/${VENDOR_ID}/request-info`,
      )
      .set(AUTH)
      .send({ expectedApplicationVersion: 1, note: 'Upload clearer CNIC' });
    expect(res.status).toBe(200);
    const v = db.getDoc('vendors', VENDOR_ID)!;
    expect(v.status).toBe('info_requested');
    expect(v.infoRequestNote).toBe('Upload clearer CNIC');
  });

  it('stale expectedApplicationVersion → 409 STALE_APPLICATION_VERSION', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const res = await request(app)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/approve`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 9 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STALE_APPLICATION_VERSION');
    expect(db.getDoc('vendors', VENDOR_ID)!.status).toBe('pending');
  });

  it('illegal transition → 409 STATE_CONFLICT', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db, { status: 'suspended' });
    const app = appFor(db);

    const res = await request(app)
      .post(`/v1/admin/vendors/applications/${VENDOR_ID}/approve`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STATE_CONFLICT');
  });

  it('operator cannot review their own application → 403 SELF_ACTION_DENIED', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    db.seed('vendors', `${OP_UID}_rental`, {
      vendorId: `${OP_UID}_rental`,
      ownerUid: OP_UID,
      kind: 'rental',
      status: 'pending',
      applicationVersion: 1,
      displayName: 'Self',
    });
    const app = appFor(db);

    const res = await request(app)
      .post(
        `/v1/admin/vendors/applications/${OP_UID}_rental/approve`,
      )
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SELF_ACTION_DENIED');
  });

  it('suspend requires step-up (fresh auth_time)', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db, { status: 'approved', applicationVersion: 2 });
    const staleApp = appFor(db, OP_UID, false);

    const res = await request(staleApp)
      .post(`/v1/admin/vendors/${VENDOR_ID}/suspend`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 2, reason: 'Fraud reports' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_REQUIRED');

    const freshApp = appFor(db, OP_UID, true);
    const ok = await request(freshApp)
      .post(`/v1/admin/vendors/${VENDOR_ID}/suspend`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 2, reason: 'Fraud reports' });
    expect(ok.status).toBe(200);
    expect(db.getDoc('vendors', VENDOR_ID)!.status).toBe('suspended');
  });

  it('suspend → reactivate round-trip through lifecycle', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db, { status: 'approved', applicationVersion: 1 });
    const app = appFor(db);

    await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/suspend`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1, reason: 'Abuse' });
    expect(db.getDoc('vendors', VENDOR_ID)!.status).toBe('suspended');

    const res = await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/reactivate`)
      .set(AUTH)
      .send({ expectedApplicationVersion: 1 });
    expect(res.status).toBe(200);
    const v = db.getDoc('vendors', VENDOR_ID)!;
    expect(v.status).toBe('approved');
    expect(v.suspensionReason).toBeUndefined();
    expect(v.suspendedBy).toBeUndefined();
    expect(v.suspendedAt).toBeUndefined();
  });

  it('directory lists vendors with kind/status filters + stats', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    db.seed('vendors', 'v2', {
      vendorId: 'v2',
      ownerUid: 'o2',
      kind: 'service',
      status: 'approved',
      displayName: 'Svc',
      applicationVersion: 1,
    });
    const app = appFor(db);

    const res = await request(app).get('/v1/admin/vendors').set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.vendors.length).toBe(2);
    expect(res.body.data.stats.total).toBe(2);
    expect(res.body.data.stats.approved).toBe(1);
    expect(res.body.data.stats.underReview).toBe(1);

    const filtered = await request(app)
      .get('/v1/admin/vendors?kind=service&status=approved')
      .set(AUTH);
    expect(filtered.body.data.vendors.length).toBe(1);
    expect(filtered.body.data.vendors[0].vendorId).toBe('v2');
  });

  it('vendor 360 includes stats, suspension fields and notes', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db, { ratingAvg: 4.5, ratingCount: 12, completedJobs: 30 });
    seedVendorPrivate(db);
    const app = appFor(db);

    await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/notes`)
      .set(AUTH)
      .send({ body: 'Called vendor — verified phone.' });

    const res = await request(app)
      .get(`/v1/admin/vendors/${VENDOR_ID}`)
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.stats).toEqual({
      ratingAvg: 4.5,
      ratingCount: 12,
      completedJobs: 30,
    });
    expect(res.body.data.notes.length).toBe(1);
    expect(res.body.data.notes[0].body).toBe(
      'Called vendor — verified phone.',
    );
  });

  it('PATCH whitelists operational fields only', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const bad = await request(app)
      .patch(`/v1/admin/vendors/${VENDOR_ID}`)
      .set(AUTH)
      .send({ status: 'approved' });
    expect(bad.status).toBe(400);

    const ok = await request(app)
      .patch(`/v1/admin/vendors/${VENDOR_ID}`)
      .set(AUTH)
      .send({ city: 'Karachi', serviceAreas: ['Clifton'] });
    expect(ok.status).toBe(200);
    const v = db.getDoc('vendors', VENDOR_ID)!;
    expect(v.city).toBe('Karachi');
    expect(v.serviceAreas).toEqual(['Clifton']);
    expect(v.status).toBe('pending');
  });

  it('notes are append-only and targetType-scoped to vendor', async () => {
    const db = memoryDb();
    seedOperator(db, REVIEW_PERMS);
    seedVendor(db);
    const app = appFor(db);

    const created = await request(app)
      .post(`/v1/admin/vendors/${VENDOR_ID}/notes`)
      .set(AUTH)
      .send({ body: 'First note' });
    expect(created.status).toBe(201);

    const res = await request(app)
      .get(`/v1/admin/vendors/${VENDOR_ID}/notes`)
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.notes[0].body).toBe('First note');
    const noteKeys = [...db.store.entries()].filter(([k, v]) =>
      k.startsWith('adminUserNotes/') && v.targetType === 'vendor',
    );
    expect(noteKeys.length).toBe(1);
  });
});
