/**
 * Online/Offline availability + minimum wallet balance enforcement.
 *
 * Covers the spec regression matrix: go-online balance gate (exact /
 * below / above threshold, config override, partner parity), manual
 * offline, DRIVER_OFFLINE on every acceptance path (offer submit,
 * invite accept, offer select), open discovery while offline,
 * auto-offline on
 * wallet debit while preserving the active job, and the admin
 * force-offline restriction lifecycle (set → blocked go-online →
 * unrestrict → manual go-online again).
 */
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';
import { waveDocId } from '../rides/dispatch_types';

const AUTH = { Authorization: 'Bearer test-token' };
const WORKER = 'test-worker-token-16';
const OP_UID = 'op-uid-1';

function authFor(uid: string) {
  return {
    verifyIdToken: vi.fn().mockResolvedValue({
      uid,
      phone_number: '+923001111111',
      auth_time: Math.floor(Date.now() / 1000),
    }),
  } as never;
}

function appFor(db: ReturnType<typeof memoryDb>, uid: string) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    internalWorkerToken: WORKER,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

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

function seedWallet(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  balanceMinor: number,
) {
  db.seed('walletAccounts', uid, {
    userId: uid,
    balanceMinor,
    currency: 'PKR',
    createdAt: 'x',
    updatedAt: 'x',
    version: 1,
  });
}

function seedApprovedDriver(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  opts: {
    online?: boolean;
    balanceMinor?: number | null;
    vehicleCategory?: string;
    driverOverrides?: Record<string, unknown>;
  } = {},
) {
  const { online = false, balanceMinor = 100_000, vehicleCategory = 'easy' } =
    opts;
  seedUser(db, uid, { role: 'driver', driverStatus: 'approved' });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    vehicle: { category: vehicleCategory },
    availabilityState: online ? 'online' : 'offline',
    ...(opts.driverOverrides ?? {}),
  });
  if (balanceMinor != null) seedWallet(db, uid, balanceMinor);
}

function seedPartner(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  opts: { online?: boolean; balanceMinor?: number | null } = {},
) {
  const { online = false, balanceMinor = 100_000 } = opts;
  seedUser(db, uid, {
    vendorApplications: {
      cargo: {
        status: 'approved',
        details: { vehicleType: 'Cargo Van', loadCapacity: '1–3 tons' },
      },
    },
  });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    availabilityState: online ? 'online' : 'offline',
  });
  if (balanceMinor != null) seedWallet(db, uid, balanceMinor);
}

function seedRide(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  overrides: Record<string, unknown> = {},
) {
  const now = Date.now();
  db.seed('rides', rideId, {
    rideId,
    passengerId: 'p1',
    assignedDriverId: null,
    state: 'SEARCHING',
    version: 1,
    requestVersion: 1,
    category: 'easy',
    serviceType: 'ride',
    pickup: { lat: 31.47, lng: 74.27, address: 'A' },
    destination: { lat: 31.53, lng: 74.36, address: 'B' },
    recommendedFareMinor: 50000,
    passengerOfferMinor: 45000,
    paymentMethod: 'CASH',
    passengerCount: 1,
    expiresAt: new Date(now + 15 * 60_000).toISOString(),
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    ...overrides,
  });
}

function seedMoveRide(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  overrides: Record<string, unknown> = {},
) {
  seedRide(db, rideId, {
    serviceType: 'move',
    category: 'move_van',
    cargo: { weightKg: 100 },
    ...overrides,
  });
}

function seedOperator(
  db: ReturnType<typeof memoryDb>,
  permissions: string[] = ['admin.access', 'drivers.suspend', 'vendors.suspend'],
) {
  db.seed('adminOperators', OP_UID, {
    role: 'super_admin',
    status: 'active',
    displayName: 'Ops',
    email: 'ops@ora.dev',
    permissions,
  });
}

function idemKey(k: string): string {
  return k.length >= 8 ? k : `${k}-pad-key`;
}

function offerOn(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  rideId: string,
  key: string,
) {
  return request(appFor(db, uid))
    .post(`/v1/rides/${rideId}/offers`)
    .set(AUTH)
    .set('Idempotency-Key', idemKey(key))
    .send({
      type: 'PASSENGER_PRICE_ACCEPTED',
      amountMinor: 45000,
      expectedRequestVersion: 1,
    });
}

function goOnline(db: ReturnType<typeof memoryDb>, uid: string) {
  return request(appFor(db, uid))
    .post('/v1/drivers/go-online')
    .set(AUTH)
    .send({});
}

describe('go-online minimum balance gate', () => {
  it('balance exactly Rs 500 (50,000 minor) is allowed online', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: 50_000 });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(200);
    expect(res.body.data.availabilityState).toBe('online');
  });

  it('balance Rs 499.99 (49,999 minor) is rejected', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: 49_999 });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
    expect(res.body.error.message).toContain('Rs 500');
    expect(db.getDoc('drivers', 'd1')!.availabilityState).toBe('offline');
  });

  it('balance above Rs 500 is allowed', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: 150_000 });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(200);
    expect(res.body.data.availabilityState).toBe('online');
  });

  it('no wallet account counts as zero balance', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: null });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
  });

  it('threshold is centrally configurable via walletConfig', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: 150_000 });
    db.seed('walletConfig', 'global', { minOnlineBalanceMinor: 200_000 });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
    expect(res.body.error.message).toContain('Rs 2000');
  });

  it('logistics partners are gated the same way', async () => {
    const db = memoryDb();
    seedPartner(db, 'lp1', { balanceMinor: 49_999 });
    const res = await goOnline(db, 'lp1');
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
  });

  it('getStatus surfaces balance, threshold and restriction state', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { balanceMinor: 75_000 });
    const res = await request(appFor(db, 'd1'))
      .get('/v1/drivers/availability')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.availabilityState).toBe('offline');
    expect(res.body.data.balanceMinor).toBe(75_000);
    expect(res.body.data.minOnlineBalanceMinor).toBe(50_000);
    expect(res.body.data.currency).toBe('PKR');
    expect(res.body.data.restricted).toBe(false);
  });
});

describe('work acceptance while offline', () => {
  it('offer submit while offline → DRIVER_OFFLINE', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: false });
    seedRide(db, 'r1');
    const res = await offerOn(db, 'd1', 'r1', 'o-off-1');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_OFFLINE');
  });

  it('move offer submit while offline → DRIVER_OFFLINE', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedPartner(db, 'lp1', { online: false });
    seedMoveRide(db, 'm1');
    const res = await offerOn(db, 'lp1', 'm1', 'o-off-2');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_OFFLINE');
  });

  it('offer submit while online succeeds (control)', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: true });
    seedRide(db, 'r1');
    const res = await offerOn(db, 'd1', 'r1', 'o-on-1');
    expect(res.status).toBe(201);
  });

  it('invite accept while offline → DRIVER_OFFLINE, claim not burned', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: false });
    seedRide(db, 'r1', { category: 'zip', serviceType: 'ride' });
    db.seed('drivers', 'd1', {
      driverId: 'd1',
      userId: 'd1',
      vehicle: { category: 'zip' },
      availabilityState: 'offline',
    });
    db.seed('rideDispatchWaves', waveDocId('r1', 1), {
      waveId: waveDocId('r1', 1),
      rideId: 'r1',
      waveNumber: 1,
      requestVersion: 1,
      driverIds: ['d1'],
      radiusKm: 10,
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
      inviteExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    const res = await request(appFor(db, 'd1'))
      .post(`/v1/rides/r1/invites/${waveDocId('r1', 1)}/accept`)
      .set(AUTH);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_OFFLINE');
    // Claim was not burned — no response doc written.
    const responses = [...db.store.keys()].filter((k) =>
      k.startsWith('driverInviteResponses/'),
    );
    expect(responses).toHaveLength(0);
  });

  it('selectOffer fails DRIVER_OFFLINE when the driver went offline after offering', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: true });
    seedRide(db, 'r1');
    const offer = await offerOn(db, 'd1', 'r1', 'o-sel-1');
    expect(offer.status).toBe(201);
    // Driver goes offline between offering and passenger selection.
    db.seed('drivers', 'd1', {
      ...db.getDoc('drivers', 'd1'),
      availabilityState: 'offline',
    });
    const sel = await request(appFor(db, 'p1'))
      .post(`/v1/rides/r1/offers/${offer.body.data.offerId}/select`)
      .set(AUTH)
      .set('Idempotency-Key', 'sel-1-key')
      .send({ expectedVersion: 2 });
    expect(sel.status).toBe(403);
    expect(sel.body.error.code).toBe('DRIVER_OFFLINE');
    // Ride stays unassigned — no partial write.
    expect(db.getDoc('rides', 'r1')!.assignedDriverId).toBeNull();
  });

  it('offline driver can browse open requests but cannot submit an offer', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: false });
    seedRide(db, 'r1');
    // Discovery stays open — browsing requests does not require online.
    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/open')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.rides).toHaveLength(1);
    // But offering is gated by the online requirement.
    const offer = await offerOn(db, 'd1', 'r1', 'o-offline-1');
    expect(offer.status).toBe(403);
    expect(offer.body.error.code).toBe('DRIVER_OFFLINE');
  });

  it('open-request discovery returns rides while online (control)', async () => {
    const db = memoryDb();
    seedUser(db, 'p1');
    seedApprovedDriver(db, 'd1', { online: true });
    seedRide(db, 'r1');
    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/open')
      .set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body.data.rides).toHaveLength(1);
  });
});

describe('manual offline', () => {
  it('go-offline flips an online driver offline; going back online re-checks balance', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 100_000 });
    const off = await request(appFor(db, 'd1'))
      .post('/v1/drivers/go-offline')
      .set(AUTH)
      .send({});
    expect(off.status).toBe(200);
    expect(db.getDoc('drivers', 'd1')!.availabilityState).toBe('offline');
    // Balance dropped below minimum while offline → re-online blocked.
    db.seed('walletAccounts', 'd1', {
      ...db.getDoc('walletAccounts', 'd1'),
      balanceMinor: 30_000,
    });
    const on = await goOnline(db, 'd1');
    expect(on.status).toBe(402);
    expect(on.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
  });
});

describe('automatic offline on low balance', () => {
  it('wallet debit below threshold takes an online driver offline atomically and preserves the active job', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 100_000 });
    // An existing assigned job — must survive the auto-offline untouched.
    seedRide(db, 'r-active', {
      assignedDriverId: 'd1',
      state: 'DRIVER_ASSIGNED',
    });
    const app = appFor(db, 'd1');
    const created = await request(app)
      .post('/v1/wallet/topups')
      .set(AUTH)
      .set('Idempotency-Key', 'wd-debit-1')
      .send({ kind: 'debit', points: 700, method: 'easypaisa' });
    expect(created.status).toBe(201);
    expect(created.body.topup.status).toBe('PENDING');
    const resolved = await request(app)
      .post(`/v1/internal/wallet/topups/${created.body.topup.topupId}/resolve`)
      .set('X-Ora-Worker-Token', WORKER)
      .send({ action: 'approve', resolvedBy: 'ops-1' });
    expect(resolved.status).toBe(200);
    // 100,000 - 70,000 = 30,000 < 50,000 → offline, atomically.
    const driverDoc = db.getDoc('drivers', 'd1')!;
    expect(db.getDoc('walletAccounts', 'd1')!.balanceMinor).toBe(30_000);
    expect(driverDoc.availabilityState).toBe('offline');
    expect(driverDoc.offlineReason).toBe('low_balance');
    // Active job is preserved, not cancelled/abandoned.
    expect(db.getDoc('rides', 'r-active')!.state).toBe('DRIVER_ASSIGNED');
    expect(db.getDoc('rides', 'r-active')!.assignedDriverId).toBe('d1');
    // New work is refused.
    seedRide(db, 'r-new');
    const offer = await offerOn(db, 'd1', 'r-new', 'o-after-auto-off');
    expect(offer.status).toBe(403);
    expect(offer.body.error.code).toBe('DRIVER_OFFLINE');
  });

  it('a debit that keeps balance above the threshold leaves the driver online', async () => {
    const db = memoryDb();
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 100_000 });
    const app = appFor(db, 'd1');
    const created = await request(app)
      .post('/v1/wallet/topups')
      .set(AUTH)
      .set('Idempotency-Key', 'wd-debit-2')
      .send({ kind: 'debit', points: 400, method: 'easypaisa' });
    const resolved = await request(app)
      .post(`/v1/internal/wallet/topups/${created.body.topup.topupId}/resolve`)
      .set('X-Ora-Worker-Token', WORKER)
      .send({ action: 'approve', resolvedBy: 'ops-1' });
    expect(resolved.status).toBe(200);
    expect(db.getDoc('walletAccounts', 'd1')!.balanceMinor).toBe(60_000);
    expect(db.getDoc('drivers', 'd1')!.availabilityState).toBe('online');
  });
});

describe('admin force-offline + restriction', () => {
  it('force-offline flips an online driver offline, sets the restriction flag and audits', async () => {
    const db = memoryDb();
    seedOperator(db);
    seedApprovedDriver(db, 'd1', { online: true });
    const res = await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/force-offline')
      .set(AUTH)
      .send({ reason: 'Unsafe driving reports' });
    expect(res.status).toBe(200);
    const doc = db.getDoc('drivers', 'd1')!;
    expect(doc.availabilityState).toBe('offline');
    expect(doc.forcedOfflineBy).toBe(OP_UID);
    const restriction = doc.availabilityRestriction as Record<string, unknown>;
    expect(restriction.active).toBe(true);
    expect(restriction.reason).toBe('Unsafe driving reports');
    expect(restriction.by).toBe(OP_UID);
    const audits = [...db.store.keys()].filter((k) =>
      k.startsWith('adminAuditLogs/'),
    );
    expect(audits.length).toBeGreaterThan(0);
    const audit = db.store.get(audits[0]!) as Record<string, unknown>;
    expect(audit.action).toBe('driver.force_offline');
    expect(audit.reason).toBe('Unsafe driving reports');
  });

  it('restricted user cannot go online even with sufficient balance', async () => {
    const db = memoryDb();
    seedOperator(db);
    seedApprovedDriver(db, 'd1', { online: true });
    await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/force-offline')
      .set(AUTH)
      .send({ reason: 'Fraud review' });
    const res = await goOnline(db, 'd1');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AVAILABILITY_RESTRICTED');
    expect(res.body.error.message).toContain('Fraud review');
    // getStatus surfaces the restriction to the app.
    const status = await request(appFor(db, 'd1'))
      .get('/v1/drivers/availability')
      .set(AUTH);
    expect(status.body.data.restricted).toBe(true);
    expect(status.body.data.restrictionReason).toBe('Fraud review');
  });

  it('unrestrict clears the flag WITHOUT going online; manual go-online then re-checks balance', async () => {
    const db = memoryDb();
    seedOperator(db);
    seedApprovedDriver(db, 'd1', { online: true });
    await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/force-offline')
      .set(AUTH)
      .send({ reason: 'Doc review' });
    const un = await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/unrestrict')
      .set(AUTH)
      .send({});
    expect(un.status).toBe(200);
    const doc = db.getDoc('drivers', 'd1')!;
    expect(
      (doc.availabilityRestriction as Record<string, unknown>).active,
    ).toBe(false);
    expect(doc.availabilityState).toBe('offline'); // NOT auto-onlined
    const on = await goOnline(db, 'd1');
    expect(on.status).toBe(200);
    expect(on.body.data.availabilityState).toBe('online');
  });

  it('unrestrict still requires balance — low-balance restricted user stays blocked after unrestrict', async () => {
    const db = memoryDb();
    seedOperator(db);
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 20_000 });
    await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/force-offline')
      .set(AUTH)
      .send({ reason: 'Review' });
    await request(appFor(db, OP_UID))
      .post('/v1/admin/drivers/d1/unrestrict')
      .set(AUTH)
      .send({});
    const on = await goOnline(db, 'd1');
    expect(on.status).toBe(402);
    expect(on.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
  });

  it('vendor route force-offline works for logistics partners and creates the doc if missing', async () => {
    const db = memoryDb();
    seedOperator(db);
    // Partner approved but never toggled online → no drivers doc yet.
    seedUser(db, 'lp-new', {
      vendorApplications: { cargo: { status: 'approved' } },
    });
    db.seed('vendors', 'lp-new_cargo', {
      vendorId: 'lp-new_cargo',
      ownerUid: 'lp-new',
      kind: 'cargo',
      status: 'approved',
    });
    const res = await request(appFor(db, OP_UID))
      .post('/v1/admin/vendors/lp-new_cargo/force-offline')
      .set(AUTH)
      .send({ reason: 'Compliance hold' });
    expect(res.status).toBe(200);
    const doc = db.getDoc('drivers', 'lp-new')!;
    expect(doc.availabilityState).toBe('offline');
    expect(
      (doc.availabilityRestriction as Record<string, unknown>).active,
    ).toBe(true);
    // Partner cannot self-online while restricted.
    seedWallet(db, 'lp-new', 100_000);
    const on = await goOnline(db, 'lp-new');
    expect(on.status).toBe(403);
    expect(on.body.error.code).toBe('AVAILABILITY_RESTRICTED');
    // Unrestrict via vendor route frees them.
    const un = await request(appFor(db, OP_UID))
      .post('/v1/admin/vendors/lp-new_cargo/unrestrict')
      .set(AUTH)
      .send({});
    expect(un.status).toBe(200);
    expect(db.getDoc('drivers', 'lp-new')!.availabilityState).toBe('offline');
  });
});

describe('configurable minimum balance — threshold change applies to existing accounts', () => {
  function putMin(
    db: ReturnType<typeof memoryDb>,
    minor: number,
  ) {
    return request(appFor(db, OP_UID))
      .put('/v1/admin/wallet-config')
      .set(AUTH)
      .send({ minOnlineBalanceMinor: minor });
  }

  it('raising the threshold takes online sub-minimum drivers offline immediately', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write']);
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 75_000 }); // Rs 750
    const res = await putMin(db, 100_000); // raise to Rs 1,000
    expect(res.status).toBe(200);
    expect(res.body.data.minOnlineBalanceMinor).toBe(100_000);
    expect(res.body.data.sweptOfflineDrivers).toBe(1);
    const doc = db.getDoc('drivers', 'd1')!;
    expect(doc.availabilityState).toBe('offline');
    expect(doc.offlineReason).toBe('low_balance');
    // They cannot come back online until topped up past the new floor.
    const on = await goOnline(db, 'd1');
    expect(on.status).toBe(402);
    expect(on.body.error.code).toBe('INSUFFICIENT_ONLINE_BALANCE');
    // Audit records the sweep count alongside the config change.
    const audits = [...db.store.keys()].filter((k) =>
      k.startsWith('adminAuditLogs/'),
    );
    const audit = db.store.get(audits[0]!) as Record<string, unknown>;
    expect(audit.action).toBe('config.wallet.update');
    expect(
      (audit.newState as Record<string, unknown>).sweptOfflineDrivers,
    ).toBe(1);
  });

  it('raise leaves above-minimum accounts online and untouched roles alone', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write']);
    seedApprovedDriver(db, 'rich', { online: true, balanceMinor: 150_000 });
    seedApprovedDriver(db, 'poor', { online: true, balanceMinor: 60_000 });
    seedApprovedDriver(db, 'already-off', {
      online: false,
      balanceMinor: 60_000,
    });
    seedPartner(db, 'lp1', { online: true, balanceMinor: 90_000 });
    const res = await putMin(db, 100_000);
    expect(res.status).toBe(200);
    expect(res.body.data.sweptOfflineDrivers).toBe(2); // poor + lp1
    expect(db.getDoc('drivers', 'rich')!.availabilityState).toBe('online');
    expect(db.getDoc('drivers', 'poor')!.availabilityState).toBe('offline');
    expect(db.getDoc('drivers', 'already-off')!.availabilityState).toBe(
      'offline',
    );
    expect(db.getDoc('drivers', 'lp1')!.availabilityState).toBe('offline');
  });

  it('online driver with no wallet account is swept offline (zero balance)', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write']);
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: null });
    const res = await putMin(db, 50_000);
    expect(res.status).toBe(200);
    expect(res.body.data.sweptOfflineDrivers).toBe(1);
    expect(db.getDoc('drivers', 'd1')!.availabilityState).toBe('offline');
  });

  it('sweep preserves restrictions and never touches active jobs', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write', 'drivers.suspend']);
    seedApprovedDriver(db, 'd1', {
      online: true,
      balanceMinor: 60_000,
      driverOverrides: {
        availabilityRestriction: {
          active: true,
          reason: 'hold',
          by: OP_UID,
          at: 'x',
        },
      },
    });
    seedRide(db, 'r-active', {
      assignedDriverId: 'd1',
      state: 'RIDE_STARTED',
    });
    const res = await putMin(db, 100_000);
    expect(res.status).toBe(200);
    const doc = db.getDoc('drivers', 'd1')!;
    expect(doc.availabilityState).toBe('offline');
    expect(
      (doc.availabilityRestriction as Record<string, unknown>).active,
    ).toBe(true);
    // The in-flight job is untouched.
    const ride = db.getDoc('rides', 'r-active')!;
    expect(ride.state).toBe('RIDE_STARTED');
    expect(ride.assignedDriverId).toBe('d1');
  });

  it('lowering the threshold offlines nobody; next go-online uses the new floor', async () => {
    const db = memoryDb();
    seedOperator(db, ['admin.access', 'config.write']);
    seedApprovedDriver(db, 'd1', { online: true, balanceMinor: 30_000 });
    const res = await putMin(db, 20_000); // lower to Rs 200
    expect(res.status).toBe(200);
    expect(res.body.data.sweptOfflineDrivers).toBe(0);
    expect(db.getDoc('drivers', 'd1')!.availabilityState).toBe('online');
    // And the new floor governs go-online immediately.
    const on = await goOnline(db, 'd1');
    expect(on.status).toBe(200); // already online → idempotent no-op
    seedApprovedDriver(db, 'd2', { online: false, balanceMinor: 30_000 });
    const on2 = await goOnline(db, 'd2');
    expect(on2.status).toBe(200); // Rs 300 ≥ Rs 200
  });
});
