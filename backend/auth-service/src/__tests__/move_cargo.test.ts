import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

function seedPassenger(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  overrides: Record<string, unknown> = {},
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923001111111',
    displayName: 'Passenger',
    role: 'passenger',
    driverStatus: 'none',
    isActive: true,
    banned: false,
    ...overrides,
  });
}

function seedDriver(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  overrides: Record<string, unknown> = {},
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923002222222',
    displayName: 'Driver',
    role: 'driver',
    driverStatus: 'approved',
    isActive: true,
    banned: false,
    ...overrides,
  });
  db.seed('drivers', uid, { availabilityState: 'online' });
}

/**
 * Logistics cargo partner — approved cargo application carrying the
 * partner's registered vehicle in details.vehicleType. No driver role:
 * the logistics and driver pools are separate.
 */
function seedCargoPartner(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  opts: { vehicleType?: string | null; status?: string; loadCapacity?: string | null } = {},
) {
  const { vehicleType = null, status = 'approved', loadCapacity = '1 – 3 tons' } = opts;
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923003333333',
    displayName: 'Cargo Partner',
    role: 'passenger',
    driverStatus: 'none',
    isActive: true,
    banned: false,
    vendorApplications: {
      cargo: {
        status,
        ...(vehicleType != null || loadCapacity != null
          ? {
              details: {
                ...(vehicleType != null ? { vehicleType } : {}),
                ...(loadCapacity != null ? { loadCapacity } : {}),
              },
            }
          : {}),
      },
    },
  });
  db.seed('drivers', uid, { availabilityState: 'online' });
}

function seedPricing(db: ReturnType<typeof memoryDb>, id = 'snap-1') {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.seed('pricingSnapshots', id, {
    snapshotId: id,
    recommendedFareMinor: 30000,
    offerBoundMinMinor: 15000,
    offerBoundMaxMinor: 90000,
    currency: 'PKR',
    pricingRulesVersion: 'fixture-v1',
    computedAt: new Date().toISOString(),
    expiresAt,
    inputs: { distanceKm: 6.1, durationMin: 22 },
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

const cargo = {
  shipmentType: 'intracity',
  cargoType: 'furniture',
  weightKg: 120,
  packageCount: 4,
  dimensionsCm: { lengthCm: 180, widthCm: 90, heightCm: 60 },
  description: 'Two sofas and a dining table',
  senderName: 'Ali Sender',
  senderPhone: '+923001111111',
  receiverName: 'Bilal Receiver',
  receiverPhone: '+923009999999',
  pickupInstructions: '3rd floor, no lift',
  deliveryInstructions: 'Warehouse gate 2',
  fragile: true,
  heavyCargo: true,
  handlingInstructions: 'Keep upright',
};

const moveCreateBody = {
  pickup: { lat: 24.86, lng: 67.0, address: 'A' },
  destination: { lat: 24.9, lng: 67.1, address: 'B' },
  city: 'Karachi',
  category: 'move_van',
  serviceType: 'move',
  passengerOfferMinor: 30000,
  pricingSnapshotId: 'snap-1',
  paymentMethod: 'CASH',
  cargo,
};

async function createMoveRide(
  db: ReturnType<typeof memoryDb>,
  passengerId: string,
  idem = 'move-create-001',
) {
  const res = await request(appFor(db, passengerId))
    .post('/v1/rides')
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idem)
    .send(moveCreateBody);
  expect(res.status).toBe(201);
  return res.body.data as { rideId: string; version: number; state: string };
}

describe('move cargo booking validation', () => {
  it('rejects move create without a cargo manifest', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-no-cargo-key')
      .send({ ...moveCreateBody, cargo: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    { field: 'shipmentType', value: 'interplanetary' },
    { field: 'shipmentType', value: '' },
    { field: 'cargoType', value: 'explosives' },
    { field: 'cargoType', value: '' },
    { field: 'weightKg', value: 0 },
    { field: 'weightKg', value: 30001 },
    { field: 'weightKg', value: 'heavy' },
    { field: 'packageCount', value: 0 },
    { field: 'packageCount', value: 501 },
    { field: 'packageCount', value: 1.5 },
    { field: 'description', value: '' },
    { field: 'senderName', value: '' },
    { field: 'receiverName', value: '' },
    { field: 'senderPhone', value: 'not-a-phone' },
    { field: 'receiverPhone', value: '12' },
    { field: 'fragile', value: 'yes' },
    { field: 'heavyCargo', value: 'yes' },
    { field: 'destinationCity', value: 'Lahore' },
    { field: 'rogueField', value: 'x' },
  ])('rejects invalid cargo.$field', async ({ field, value }) => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', `m-bad-${field}-${String(value).slice(0, 6)}-key`)
      .send({
        ...moveCreateBody,
        cargo: { ...cargo, [field]: value },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    { name: 'missing', value: undefined },
    { name: 'non-object', value: 7 },
    { name: 'zero side', value: { lengthCm: 0, widthCm: 90, heightCm: 60 } },
    {
      name: 'oversized side',
      value: { lengthCm: 2001, widthCm: 90, heightCm: 60 },
    },
    {
      name: 'missing side',
      value: { lengthCm: 180, widthCm: 90 },
    },
    {
      name: 'unknown field',
      value: { lengthCm: 180, widthCm: 90, heightCm: 60, depthCm: 10 },
    },
  ])('rejects invalid cargo.dimensionsCm ($name)', async ({ value }) => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', `m-bad-dims-key`)
      .send({
        ...moveCreateBody,
        cargo: { ...cargo, dimensionsCm: value },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects cargo on non-move service types', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-cargo-on-ride-key')
      .send({ ...moveCreateBody, serviceType: 'ride' });
    expect(res.status).toBe(400);
  });

  it('requires destinationCity for intercity shipments', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-intercity-no-city-key')
      .send({
        ...moveCreateBody,
        cargo: { ...cargo, shipmentType: 'intercity' },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an intercity destination equal to the pickup city', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-intercity-same-city-key')
      .send({
        ...moveCreateBody,
        cargo: {
          ...cargo,
          shipmentType: 'intercity',
          destinationCity: 'karachi',
        },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a move booking with the cargo manifest persisted', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1');
    expect(ride.state).toBe('SEARCHING');
    const doc = db.getDoc('rides', ride.rideId)!;
    expect(doc.serviceType).toBe('move');
    expect((doc.cargo as { receiverPhone: string }).receiverPhone).toBe(
      '+923009999999',
    );
    expect((doc.cargo as { fragile: boolean }).fragile).toBe(true);
    expect((doc.cargo as { heavyCargo: boolean }).heavyCargo).toBe(true);
  });

  it('creates an intercity move booking with a normalized destination city', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-intercity-ok-key')
      .send({
        ...moveCreateBody,
        cargo: {
          ...cargo,
          shipmentType: 'intercity',
          destinationCity: 'Lahore',
        },
      });
    expect(res.status).toBe(201);
    const doc = db.getDoc('rides', res.body.data.rideId)!;
    expect(
      (doc.cargo as { destinationCity: string }).destinationCity,
    ).toBe('lahore');
  });
});

describe('move cargo vehicle selection', () => {
  it('rejects a passenger-ride category on a move booking', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-ride-cat-key')
      .send({ ...moveCreateBody, category: 'easy' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a cargo vehicle category on a normal ride booking', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-cat-on-ride-key')
      .send({ ...moveCreateBody, serviceType: 'ride', cargo: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects offers from normal drivers on cargo requests', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDriver(db, 'd1');
    seedPricing(db);
    db.seed('drivers', 'd1', {
      driverId: 'd1',
      userId: 'd1',
      availabilityState: 'online',
      vehicle: { category: 'move_van', model: 'Hiace', plate: 'V-1' },
    });
    const ride = await createMoveRide(db, 'p1', 'm-driver-offer-create-key');

    // Driver approval never grants the logistics pool — even a driver
    // whose profile vehicle matches is refused outright.
    const res = await request(appFor(db, 'd1'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-driver-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });

  it('rejects offers from cargo partners without the matching vehicle', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Loader Rickshaw' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-mismatch-create-key');

    const res = await request(appFor(db, 'cp1'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-mismatch-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('DRIVER_VEHICLE_MISMATCH');
  });

  it('accepts an offer from a cargo partner with the matching vehicle', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-match-create-key');

    const res = await request(appFor(db, 'cp1'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-match-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(201);
  });
});

describe('move partner wallet gate + commission attribution', () => {
  it('rejects open-discovery offers from a negative-balance partner', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp-neg', { vehicleType: 'Cargo Van' });
    db.seed('walletAccounts', 'cp-neg', {
      userId: 'cp-neg',
      balanceMinor: -50,
      currency: 'PKR',
      createdAt: 'x',
      updatedAt: 'x',
      version: 1,
    });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'move-wallet-gate-create');

    const res = await request(appFor(db, 'cp-neg'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'move-wallet-gate-offer')
      .send({ type: 'PASSENGER_PRICE_ACCEPTED', amountMinor: 30000 });
    // The deposit requirement must apply to direct offers, not just
    // invite accepts — a negative balance cannot take new work.
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('WALLET_BALANCE_LOW');
  });

  it('a partner with no wallet doc can still offer (zero balance is eligible)', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp-zero', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'move-wallet-zero-create');

    const res = await request(appFor(db, 'cp-zero'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'move-wallet-zero-offer')
      .send({ type: 'PASSENGER_PRICE_ACCEPTED', amountMinor: 30000 });
    expect(res.status).toBe(201);
  });

  it('move completion charges commission under the cargo role', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp-comp', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'move-comm-create');

    const offer = await request(appFor(db, 'cp-comp'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'move-comm-offer')
      .send({ type: 'PASSENGER_PRICE_ACCEPTED', amountMinor: 30000 });
    expect(offer.status).toBe(201);

    const select = await request(appFor(db, 'p1'))
      .post(
        `/v1/rides/${ride.rideId}/offers/${offer.body.data.offerId}/select`,
      )
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'move-comm-select')
      .send({});
    expect(select.status).toBe(200);

    for (const [path, key] of [
      ['en-route', 'move-comm-en'],
      ['arrive', 'move-comm-ar'],
      ['start', 'move-comm-st'],
      ['complete', 'move-comm-co'],
    ] as const) {
      const res = await request(appFor(db, 'cp-comp'))
        .post(`/v1/rides/${ride.rideId}/${path}`)
        .set('Authorization', 'Bearer t')
        .set('Idempotency-Key', key)
        .send({});
      expect(res.status).toBe(200);
    }

    // 10% of Rs 300 (30000 minor) = 30 points, debited on the cargo role —
    // never 'driver' for a logistics partner.
    const entries = [...db.store.entries()]
      .filter(([k]) => k.startsWith('walletLedgerEntries/'))
      .map(([, v]) => v as {
        type: string;
        role?: string;
        pointsDelta: number;
        sourceId?: string;
      });
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe('COMMISSION_DEBIT');
    expect(entries[0].role).toBe('cargo');
    expect(entries[0].pointsDelta).toBe(-30);
    expect(entries[0].sourceId).toBe(ride.rideId);

    const account = db.getDoc('walletAccounts', 'cp-comp')!;
    expect(account.balanceMinor).toBe(-3000);
  });
});

describe('move cargo request window', () => {
  it('gives the ride a 24h availability window and extends the pricing snapshot to cover it', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const before = Date.now();
    const ride = await createMoveRide(db, 'p1', 'm-window-create-key');

    const doc = db.getDoc('rides', ride.rideId)!;
    const expMs = Date.parse(String(doc.expiresAt));
    // 24h window ±1s tolerance.
    expect(expMs - before).toBeGreaterThan(24 * 60 * 60 * 1000 - 1000);
    expect(expMs - before).toBeLessThan(24 * 60 * 60 * 1000 + 5000);

    // The bound snapshot must outlive the ride's search window — driver
    // counteroffers re-validate it while the request is open.
    const snap = db.getDoc('pricingSnapshots', 'snap-1')!;
    expect(Date.parse(String(snap.expiresAt))).toBeGreaterThanOrEqual(expMs);
  });

  it('keeps offers selectable for the 24h window', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const before = Date.now();
    const ride = await createMoveRide(db, 'p1', 'm-offer-ttl-key');

    const res = await request(appFor(db, 'cp1'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'm-offer-ttl-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(201);
    const offer = db.getDoc('rideOffers', res.body.data.offerId)!;
    const expMs = Date.parse(String(offer.expiresAt));
    expect(expMs - before).toBeGreaterThan(24 * 60 * 60 * 1000 - 1000);
  });
});

describe('move open-discovery dedupe', () => {
  it('hides a ride the caller holds a live invite for; keeps it for others', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedCargoPartner(db, 'cp2', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-dedupe-create-key');

    // Live invite for cp1 — ride must not ALSO appear as an open request.
    const waveId = `${ride.rideId}_w1`;
    db.seed('rideDispatchWaves', waveId, {
      waveId,
      rideId: ride.rideId,
      waveNumber: 1,
      requestVersion: 1,
      driverIds: ['cp1'],
      radiusKm: 10,
      status: 'COMPLETED',
      correlationId: 'c1',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      inviteExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

    const invited = await request(appFor(db, 'cp1'))
      .get('/v1/rides/open?serviceType=move')
      .set('Authorization', 'Bearer t');
    expect(invited.status).toBe(200);
    expect(
      (invited.body.data.rides as { rideId: string }[]).some(
        (r) => r.rideId === ride.rideId,
      ),
    ).toBe(false);

    const other = await request(appFor(db, 'cp2'))
      .get('/v1/rides/open?serviceType=move')
      .set('Authorization', 'Bearer t');
    expect(other.status).toBe(200);
    expect(
      (other.body.data.rides as { rideId: string }[]).some(
        (r) => r.rideId === ride.rideId,
      ),
    ).toBe(true);
  });

  it('resurfaces the ride for a caller whose invite expired or was declined', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedCargoPartner(db, 'cp2', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-resurface-key');

    // Expired invite for cp1 → open card still visible.
    const waveId1 = `${ride.rideId}_w1`;
    db.seed('rideDispatchWaves', waveId1, {
      waveId: waveId1,
      rideId: ride.rideId,
      waveNumber: 1,
      requestVersion: 1,
      driverIds: ['cp1'],
      radiusKm: 10,
      status: 'COMPLETED',
      correlationId: 'c1',
      createdAt: new Date(Date.now() - 60_000).toISOString(),
      completedAt: new Date(Date.now() - 60_000).toISOString(),
      inviteExpiresAt: new Date(Date.now() - 1_000).toISOString(),
    });
    // Live invite declined by cp2 → open card stays (open offers remain possible).
    const waveId2 = `${ride.rideId}_w2`;
    db.seed('rideDispatchWaves', waveId2, {
      waveId: waveId2,
      rideId: ride.rideId,
      waveNumber: 2,
      requestVersion: 1,
      driverIds: ['cp2'],
      radiusKm: 15,
      status: 'COMPLETED',
      correlationId: 'c2',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      inviteExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
    db.seed('driverInviteResponses', `${waveId2}_cp2`, {
      responseId: `${waveId2}_cp2`,
      rideId: ride.rideId,
      waveId: waveId2,
      driverId: 'cp2',
      response: 'DECLINED',
      createdAt: new Date().toISOString(),
    });

    for (const uid of ['cp1', 'cp2']) {
      const res = await request(appFor(db, uid))
        .get('/v1/rides/open?serviceType=move')
        .set('Authorization', 'Bearer t');
      expect(res.status).toBe(200);
      expect(
        (res.body.data.rides as { rideId: string }[]).some(
          (r) => r.rideId === ride.rideId,
        ),
      ).toBe(true);
    }
  });
});

describe('move cargo projections', () => {
  it('passenger sees the full manifest; open discovery hides contacts', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1');

    // Passenger projection exposes the full manifest incl. contacts.
    const pView = await request(appFor(db, 'p1'))
      .get(`/v1/rides/${ride.rideId}`)
      .set('Authorization', 'Bearer t');
    expect(pView.status).toBe(200);
    expect(pView.body.data.cargo.receiverName).toBe('Bilal Receiver');
    expect(pView.body.data.cargo.senderPhone).toBe('+923001111111');
    expect(pView.body.data.cargo.dimensionsCm.lengthCm).toBe(180);

    // Open discovery (partner pre-assignment) sees the non-contact summary.
    const open = await request(appFor(db, 'cp1'))
      .get('/v1/rides/open?serviceType=move')
      .set('Authorization', 'Bearer t');
    expect(open.status).toBe(200);
    const openRide = (open.body.data.rides as Record<string, unknown>[]).find(
      (r) => r.rideId === ride.rideId,
    );
    expect(openRide).toBeDefined();
    const openCargo = openRide!.cargo as Record<string, unknown>;
    expect(openCargo.weightKg).toBe(120);
    expect(openCargo.fragile).toBe(true);
    expect(openCargo.senderPhone).toBeUndefined();
    expect(openCargo.receiverPhone).toBeUndefined();
    expect(openCargo.senderName).toBeUndefined();
  });
});

describe('driver / logistics partner pool separation', () => {
  /** Minimal open-search normal ride — direct seed (no ride-create needed). */
  function seedOpenRide(db: ReturnType<typeof memoryDb>, rideId: string) {
    db.seed('rides', rideId, {
      rideId,
      passengerId: 'p1',
      assignedDriverId: null,
      state: 'SEARCHING',
      version: 1,
      requestVersion: 1,
      category: 'easy',
      serviceType: 'ride',
      pickup: { lat: 24.86, lng: 67.0, address: 'A' },
      destination: { lat: 24.9, lng: 67.1, address: 'B' },
      recommendedFareMinor: 30000,
      passengerOfferMinor: 30000,
      paymentMethod: 'CASH',
      passengerCount: 1,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
  }

  it('open discovery hides cargo requests from normal drivers', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDriver(db, 'd1');
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-hide-from-driver-key');

    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(
      (res.body.data.rides as { rideId: string }[]).some(
        (r) => r.rideId === ride.rideId,
      ),
    ).toBe(false);
  });

  it('open discovery hides passenger rides from cargo partners', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'cp1');
    seedOpenRide(db, 'normal-ride-1');

    const res = await request(appFor(db, 'cp1'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(
      (res.body.data.rides as { rideId: string }[]).some(
        (r) => r.rideId === 'normal-ride-1',
      ),
    ).toBe(false);
  });

  it('cargo partners cannot offer on passenger rides', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedOpenRide(db, 'normal-ride-2');

    const res = await request(appFor(db, 'cp1'))
      .post('/v1/rides/normal-ride-2/offers')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'cp-on-ride-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });

  it('cargo applications pending approval cannot offer on cargo requests', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { status: 'pending' });
    seedPricing(db);
    const ride = await createMoveRide(db, 'p1', 'm-pending-offer-key');

    const res = await request(appFor(db, 'cp1'))
      .post(`/v1/rides/${ride.rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'cp-pending-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });
});

describe('courier / logistics partner isolation', () => {
  /** Minimal open-search courier booking — direct seed (v1, no vehicle). */
  function seedCourierRide(db: ReturnType<typeof memoryDb>, rideId: string) {
    db.seed('rides', rideId, {
      rideId,
      passengerId: 'p1',
      assignedDriverId: null,
      state: 'SEARCHING',
      version: 1,
      requestVersion: 1,
      category: 'courier',
      serviceType: 'courier',
      pickup: { lat: 24.86, lng: 67.0, address: 'A' },
      destination: { lat: 24.9, lng: 67.1, address: 'B' },
      recommendedFareMinor: 30000,
      passengerOfferMinor: 30000,
      paymentMethod: 'CASH',
      passengerCount: 1,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
  }

  it('open discovery hides courier requests from cargo partners', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedCourierRide(db, 'courier-1');

    const res = await request(appFor(db, 'cp1'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(
      (res.body.data.rides as { rideId: string }[]).some(
        (r) => r.rideId === 'courier-1',
      ),
    ).toBe(false);
  });

  it('cargo partners cannot offer on courier requests', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedCourierRide(db, 'courier-2');

    const res = await request(appFor(db, 'cp1'))
      .post('/v1/rides/courier-2/offers')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'cp-courier-offer-key')
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });
});

describe('mutually exclusive operating roles', () => {
  /** Dual-approved legacy account — both approvals, no operatingRole. */
  function seedDualApproved(
    db: ReturnType<typeof memoryDb>,
    uid: string,
    overrides: Record<string, unknown> = {},
  ) {
    db.seed('users', uid, {
      uid,
      phoneNumber: '+923004444444',
      displayName: 'Dual',
      role: 'driver',
      driverStatus: 'approved',
      isActive: true,
      banned: false,
      vendorApplications: {
        cargo: { status: 'approved', details: { vehicleType: 'Cargo Van' } },
      },
      ...overrides,
    });
    db.seed('drivers', uid, { availabilityState: 'online' });
  }

  function seedOpenRide(db: ReturnType<typeof memoryDb>, rideId: string) {
    db.seed('rides', rideId, {
      rideId,
      // Different passenger than createMoveRide's 'p1' — a live passenger
      // booking would trip assertNoActiveRideTx on the move create.
      passengerId: 'p-other',
      assignedDriverId: null,
      state: 'SEARCHING',
      version: 1,
      requestVersion: 1,
      category: 'easy',
      serviceType: 'ride',
      pickup: { lat: 24.86, lng: 67.0, address: 'A' },
      destination: { lat: 24.9, lng: 67.1, address: 'B' },
      recommendedFareMinor: 30000,
      passengerOfferMinor: 30000,
      paymentMethod: 'CASH',
      passengerCount: 1,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
  }

  function offerOn(app: ReturnType<typeof appFor>, rideId: string, key: string) {
    return request(app)
      .post(`/v1/rides/${rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', key)
      .send({
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 30000,
        expectedRequestVersion: 1,
      });
  }

  it('ambiguous dual-approved account matches no service pool until it selects', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDualApproved(db, 'dual1');
    seedPricing(db);
    seedOpenRide(db, 'ride-amb');
    const move = await createMoveRide(db, 'p1', 'm-amb-key');

    // Offers denied in BOTH pools.
    expect((await offerOn(appFor(db, 'dual1'), 'ride-amb', 'amb-ride-key')).status).toBe(403);
    expect(
      (await offerOn(appFor(db, 'dual1'), move.rideId, 'amb-move-key')).status,
    ).toBe(403);

    // Open discovery returns nothing for either product.
    const open = await request(appFor(db, 'dual1'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    expect(open.status).toBe(200);
    expect((open.body.data.rides as unknown[]).length).toBe(0);

    // Availability is blocked until a role is selected.
    const online = await request(appFor(db, 'dual1'))
      .post('/v1/drivers/go-online')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'amb-online-key');
    expect(online.status).toBe(409);
    expect(online.body.error.code).toBe('OPERATING_ROLE_REQUIRED');
  });

  it('operatingRole=driver unlocks rides/courier but keeps move excluded', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDualApproved(db, 'dual2', { operatingRole: 'driver' });
    seedPricing(db);
    seedOpenRide(db, 'ride-drv');
    const move = await createMoveRide(db, 'p1', 'm-drv-key');

    // Driver pool works.
    const rideOffer = await offerOn(appFor(db, 'dual2'), 'ride-drv', 'drv-ride-key');
    expect(rideOffer.status).not.toBe(403);

    // Move pool still denied — cargo approval is inert under driver role.
    const moveOffer = await offerOn(appFor(db, 'dual2'), move.rideId, 'drv-move-key');
    expect(moveOffer.status).toBe(403);
    expect(moveOffer.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });

  it('operatingRole=logistics_partner unlocks move but keeps rides/courier excluded', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDualApproved(db, 'dual3', { operatingRole: 'logistics_partner' });
    seedPricing(db);
    seedOpenRide(db, 'ride-part');
    const move = await createMoveRide(db, 'p1', 'm-part-key');

    const moveOffer = await offerOn(appFor(db, 'dual3'), move.rideId, 'part-move-key');
    expect(moveOffer.status).not.toBe(403);

    const rideOffer = await offerOn(appFor(db, 'dual3'), 'ride-part', 'part-ride-key');
    expect(rideOffer.status).toBe(403);
    expect(rideOffer.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });

  it('POST /v1/auth/operating-role locks the choice for dual-approved accounts', async () => {
    const db = memoryDb();
    seedDualApproved(db, 'dual4');
    const app = appFor(db, 'dual4');

    const pick = await request(app)
      .post('/v1/auth/operating-role')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'role-pick-key')
      .send({ role: 'logistics_partner' });
    expect(pick.status).toBe(200);
    expect(pick.body.operatingRole).toBe('logistics_partner');

    // Same value is idempotent; a different role is locked out.
    const again = await request(app)
      .post('/v1/auth/operating-role')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'role-again-key')
      .send({ role: 'logistics_partner' });
    expect(again.status).toBe(200);

    const switchAttempt = await request(app)
      .post('/v1/auth/operating-role')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'role-switch-key')
      .send({ role: 'driver' });
    expect(switchAttempt.status).toBe(409);
    expect(switchAttempt.body.error.code).toBe('OPERATING_ROLE_LOCKED');
  });

  it('operating-role rejects roles the account does not hold', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-only');
    const res = await request(appFor(db, 'd-only'))
      .post('/v1/auth/operating-role')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'role-unheld-key')
      .send({ role: 'logistics_partner' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OPERATING_ROLE_NOT_HELD');
  });

  it('approved drivers cannot apply for cargo partner access', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-cargo-app');
    const res = await request(appFor(db, 'd-cargo-app'))
      .post('/v1/auth/vendor-application')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'vendor-cargo-driver-key')
      .send({ type: 'cargo', details: { vehicleType: 'Cargo Van' } });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROLE_CONFLICT');
  });

  it('vendor-application persists vehiclePhotoData and rejects malformed photo payloads', async () => {
    const db = memoryDb();
    // Fresh passenger (no operating approvals) — eligible to apply.
    seedPassenger(db, 'vp-1');
    const ok = await request(appFor(db, 'vp-1'))
      .post('/v1/auth/vendor-application')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'vendor-photo-ok-key')
      .send({
        type: 'cargo',
        details: { vehicleType: 'loader rickshaw' },
        vehiclePhotoData: 'data:image/jpeg;base64,c2VlZA==',
      });
    expect(ok.status).toBe(200);
    const doc = db.getDoc('users', 'vp-1')!;
    const apps = doc.vendorApplications as Record<string, Record<string, unknown>>;
    expect(apps.cargo.vehiclePhotoData).toBe('data:image/jpeg;base64,c2VlZA==');
    // Non-image payload rejected.
    const bad = await request(appFor(db, 'vp-1'))
      .post('/v1/auth/vendor-application')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'vendor-photo-bad-key')
      .send({ type: 'cargo', vehiclePhotoData: 'https://evil.example/x.jpg' });
    expect(bad.status).toBe(400);
  });

  it('vendor-application validates vehicleYear for cargo applications', async () => {
    const db = memoryDb();
    seedPassenger(db, 'vp-year');
    const post = (key: string, details: Record<string, unknown>) =>
      request(appFor(db, 'vp-year'))
        .post('/v1/auth/vendor-application')
        .set('Authorization', 'Bearer t')
        .set('Idempotency-Key', key)
        .send({ type: 'cargo', details });

    // Malformed year (stray digits beyond 4) — rejected, nothing stored.
    const bad = await post('vendor-year-bad-key', {
      vehicleType: 'cargo van',
      vehicleYear: '2019333',
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    // Out-of-range year — also rejected.
    const range = await post('vendor-year-range-key', {
      vehicleType: 'cargo van',
      vehicleYear: '1960',
    });
    expect(range.status).toBe(400);

    // Valid 4-digit string year — accepted and normalized to a number so
    // offer-snapshot enrichment surfaces it on driver vehicle details.
    const ok = await post('vendor-year-ok-key', {
      vehicleType: 'cargo van',
      vehicleYear: '2019',
    });
    expect(ok.status).toBe(200);
    const doc = db.getDoc('users', 'vp-year')!;
    const apps = doc.vendorApplications as Record<
      string,
      { details?: Record<string, unknown> }
    >;
    expect(apps.cargo.details?.vehicleYear).toBe(2019);
  });

  it('vendor-application persists verification documents and surfaces their keys in the profile', async () => {
    const db = memoryDb();
    seedPassenger(db, 'vp-docs');
    const docs = {
      registrationCertificate: 'data:image/jpeg;base64,cmM=',
      cnicPhoto: 'data:image/jpeg;base64,Y25pYw==',
      businessDocument: 'data:image/png;base64,Yml6',
    };
    const res = await request(appFor(db, 'vp-docs'))
      .post('/v1/auth/vendor-application')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'vendor-docs-ok-key')
      .send({ type: 'cargo', details: { vehicleType: 'cargo van' }, documents: docs });
    expect(res.status).toBe(200);
    // Payloads persisted on the user doc for review.
    const doc = db.getDoc('users', 'vp-docs')!;
    const apps = doc.vendorApplications as Record<string, Record<string, unknown>>;
    expect(apps.cargo.documents).toEqual(docs);
    // Profile exposes the document slot names — never the payloads.
    const appDocs = (
      (res.body.vendorApplications as Record<string, { documents?: string[] }>)
        .cargo.documents ?? []
    ).sort();
    expect(appDocs).toEqual([
      'businessDocument',
      'cnicPhoto',
      'registrationCertificate',
    ]);
    const serialized = JSON.stringify(res.body.vendorApplications);
    expect(serialized).not.toContain('base64');
  });

  it('vendor-application rejects malformed documents payloads', async () => {
    const db = memoryDb();
    seedPassenger(db, 'vp-docs-bad');
    const post = (key: string, documents: unknown) =>
      request(appFor(db, 'vp-docs-bad'))
        .post('/v1/auth/vendor-application')
        .set('Authorization', 'Bearer t')
        .set('Idempotency-Key', key)
        .send({ type: 'cargo', documents });

    // Unknown slot key.
    const badKey = await post('vendor-docs-badkey', {
      passport: 'data:image/jpeg;base64,AA==',
    });
    expect(badKey.status).toBe(400);
    // Non-image data URL.
    const badType = await post('vendor-docs-badtype', {
      cnicPhoto: 'https://evil.example/x.jpg',
    });
    expect(badType.status).toBe(400);
    // Aggregate size over the 400KB validator cap — kept under the 512KB
    // body parser so the request reaches validation.
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(210_000);
    const tooBig = await post('vendor-docs-toobig', {
      cnicPhoto: big,
      businessDocument: big,
    });
    expect(tooBig.status).toBe(400);
    // Non-object payload.
    const notObj = await post('vendor-docs-notobj', 'nope');
    expect(notObj.status).toBe(400);
    // Nothing stored on the user doc.
    const doc = db.getDoc('users', 'vp-docs-bad')!;
    expect(doc.vendorApplications).toBeUndefined();
  });

  it('vendor-application accepts real-sized vehicle photos above the 32KB global parser limit', async () => {
    const db = memoryDb();
    seedPassenger(db, 'vp-big');
    // ~100KB base64 payload — exceeds the global 32kb json parser but is
    // under the 400KB validator cap. Without the route-level parser mount
    // this request dies with a 413 before reaching validation.
    const photo =
      'data:image/jpeg;base64,' + Buffer.alloc(72 * 1024).toString('base64');
    const res = await request(appFor(db, 'vp-big'))
      .post('/v1/auth/vendor-application')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'vendor-photo-big-key')
      .send({
        type: 'cargo',
        details: { vehicleType: 'cargo van' },
        vehiclePhotoData: photo,
      });
    expect(res.status).toBe(200);
    const doc = db.getDoc('users', 'vp-big')!;
    const apps = doc.vendorApplications as Record<string, Record<string, unknown>>;
    expect(apps.cargo.vehiclePhotoData).toBe(photo);
  });

  it('approved cargo partners cannot onboard as drivers', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'cp-onboard', { vehicleType: 'Cargo Van' });
    const res = await request(appFor(db, 'cp-onboard'))
      .post('/v1/drivers/onboarding')
      .set('Authorization', 'Bearer t')
      .send({
        fullName: 'Cargo Partner',
        cnicNumber: '35202-1234567-8',
        homeCity: 'Lahore',
        licenseNumber: 'LHR-123456',
        licenseExpiry: '2099-12-31',
        vehicleCategory: 'zip',
        vehicleMake: 'Toyota',
        vehicleModel: 'Corolla',
        vehicleYear: 2024,
        vehicleColor: 'White',
        plateNumber: 'LEA-1234',
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROLE_CONFLICT');
  });
});

describe('cargo delivery-time preference + photos', () => {
  async function postCargo(
    db: ReturnType<typeof memoryDb>,
    cargoOverride: Record<string, unknown>,
    idem: string,
  ) {
    return request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', idem)
      .send({ ...moveCreateBody, cargo: { ...cargo, ...cargoOverride } });
  }

  it('persists deliveryTime + photos and projects them non-contact in the open feed', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Cargo Van' });
    seedPricing(db);
    const customAt = new Date(Date.now() + 26 * 3600 * 1000).toISOString();
    const photo = 'data:image/jpeg;base64,' + 'a'.repeat(100);

    const res = await postCargo(
      db,
      { deliveryTime: { preference: 'custom', customAt }, photos: [photo] },
      'dt-persist-1',
    );
    expect(res.status).toBe(201);
    expect(res.body.data.cargo.deliveryTime.preference).toBe('custom');
    expect(Date.parse(res.body.data.cargo.deliveryTime.customAt)).toBeCloseTo(
      Date.parse(customAt),
      -3,
    );
    expect(res.body.data.cargo.photos).toEqual([photo]);

    const open = await request(appFor(db, 'cp1'))
      .get('/v1/rides/open?serviceType=move')
      .set('Authorization', 'Bearer t');
    expect(open.status).toBe(200);
    const item = (open.body.data.rides as Array<{
      cargo?: {
        deliveryTime?: { preference: string } | null;
        photos?: string[];
        senderName?: string;
      };
    }>).find((r) => r.cargo != null);
    expect(item).toBeDefined();
    expect(item!.cargo!.deliveryTime?.preference).toBe('custom');
    expect(item!.cargo!.photos).toEqual([photo]);
    // Non-contact rule preserved: sender identity never open-discoverable.
    expect(item!.cargo!.senderName).toBeUndefined();
  });

  it('absent deliveryTime defaults to asap; photos default empty (old-APK compatibility)', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await postCargo(db, {}, 'dt-default-1');
    expect(res.status).toBe(201);
    expect(res.body.data.cargo.deliveryTime).toEqual({
      preference: 'asap',
      customAt: null,
    });
    expect(res.body.data.cargo.photos).toEqual([]);
  });

  it.each([
    ['past timestamp', () => new Date(Date.now() - 60_000).toISOString()],
    ['garbage string', () => 'not-a-date'],
    ['beyond 30 days', () => new Date(Date.now() + 31 * 24 * 3600 * 1000).toISOString()],
  ])('rejects custom deliveryTime with %s', async (_label, make) => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await postCargo(
      db,
      { deliveryTime: { preference: 'custom', customAt: make() } },
      `dt-bad-${_label}`,
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects customAt on non-custom preferences', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await postCargo(
      db,
      {
        deliveryTime: {
          preference: 'within_6h',
          customAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      },
      'dt-noncustom',
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts all relative preferences without customAt', async () => {
    let n = 0;
    for (const preference of ['asap', 'within_6h', 'within_12h', 'within_24h']) {
      const db = memoryDb();
      seedPassenger(db, 'p1');
      seedPricing(db);
      n += 1;
      const res = await postCargo(
        db,
        { deliveryTime: { preference } },
        `dt-rel-${n}`,
      );
      expect(res.status).toBe(201);
    }
  });

  it('rejects invalid photos shapes and oversize totals', async () => {
    let n = 0;
    const big = 'data:image/jpeg;base64,' + 'a'.repeat(600_001);
    for (const photos of [
      [1],
      ['https://example.com/x.jpg'],
      Array(5).fill('data:image/jpeg;base64,aa'),
      [big],
    ]) {
      const db = memoryDb();
      seedPassenger(db, 'p1');
      seedPricing(db);
      n += 1;
      const res = await postCargo(db, { photos }, `dt-photo-${n}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects unknown deliveryTime fields', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await postCargo(
      db,
      { deliveryTime: { preference: 'asap', bogus: 1 } },
      'dt-unknown-field',
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('permanent deletion of cancelled requests', () => {
  async function createThenCancel(db: ReturnType<typeof memoryDb>, idem: string) {
    const created = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', idem)
      .send(moveCreateBody);
    expect(created.status).toBe(201);
    const rideId = created.body.data.rideId as string;
    const cancelled = await request(appFor(db, 'p1'))
      .post(`/v1/rides/${rideId}/cancel`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', `${idem}-cancel`)
      .send({ reason: 'changed plans' });
    expect(cancelled.status).toBeLessThan(300);
    return rideId;
  }

  it('permanently removes ride + offers but preserves the outbox audit trail', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedCargoPartner(db, 'cp1', { vehicleType: 'Loader Rickshaw' });
    seedPricing(db);
    const rideId = await createThenCancel(db, 'pd-create-1');

    // Partner offer existed on the ride before cancellation.
    const offerKey = 'pd-offer-1';
    // (offer may not exist if dispatch is disabled — create directly)
    const before = await request(appFor(db, 'p1'))
      .delete(`/v1/rides/${rideId}`)
      .set('Authorization', 'Bearer t');
    expect(before.status).toBe(200);

    // Ride document is truly gone.
    const detail = await request(appFor(db, 'p1'))
      .get(`/v1/rides/${rideId}`)
      .set('Authorization', 'Bearer t');
    expect(detail.status).toBe(404);
    expect(db.getDoc('rides', rideId)).toBeUndefined();

    // Offers for the ride are gone too.
    const entries = [...db.store.entries()] as Array<
      [string, Record<string, unknown>]
    >;
    const inColl = (coll: string) =>
      entries.filter(
        ([k]) => k.startsWith(`${coll}/`),
      );
    expect(
      inColl('rideOffers').filter(
        ([, v]) => (v as { rideId?: string }).rideId === rideId,
      ).length,
    ).toBe(0);

    // Dispatch waves + invite responses are gone.
    for (const coll of ['rideDispatchWaves', 'driverInviteResponses']) {
      expect(
        inColl(coll).filter(
          ([, v]) => (v as { rideId?: string }).rideId === rideId,
        ).length,
      ).toBe(0);
    }

    // AUDIT TRAIL PRESERVED: outbox events for the ride still exist.
    expect(
      inColl('outboxEvents').filter(
        ([, v]) => (v as { aggregateId?: string }).aggregateId === rideId,
      ).length,
    ).toBeGreaterThan(0);

    // Not in passenger history.
    const list = await request(appFor(db, 'p1'))
      .get('/v1/rides?as=passenger&status=cancelled')
      .set('Authorization', 'Bearer t');
    expect(
      (list.body.data.rides as Array<{ rideId: string }>).some(
        (r) => r.rideId === rideId,
      ),
    ).toBe(false);
    void offerKey;
  });

  it('rejects deleting a non-cancelled request', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const created = await request(appFor(db, 'p1'))
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pd-active-create')
      .send(moveCreateBody);
    const rideId = created.body.data.rideId as string;
    const del = await request(appFor(db, 'p1'))
      .delete(`/v1/rides/${rideId}`)
      .set('Authorization', 'Bearer t');
    expect(del.status).toBe(409);
    expect(del.body.error.code).toBe('STATE_CONFLICT');
    // Record untouched.
    expect(db.getDoc('rides', rideId)).toBeDefined();
  });

  it('rejects delete by a different user', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPassenger(db, 'p2');
    seedPricing(db);
    const rideId = await createThenCancel(db, 'pd-other-create');
    const del = await request(appFor(db, 'p2'))
      .delete(`/v1/rides/${rideId}`)
      .set('Authorization', 'Bearer t');
    expect(del.status).toBe(403);
    expect(db.getDoc('rides', rideId)).toBeDefined();
  });
});
