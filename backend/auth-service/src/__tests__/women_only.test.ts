/**
 * Women-Only rides — a ride request carrying `womenOnly: true` may only be
 * discovered, offered on, invited to and assigned to drivers flagged
 * `drivers/{uid}.womenOnly === true` (admin verification). The flag rides
 * on top of the normal `serviceType: 'ride'` flow — pricing, offers and
 * the state machine are unchanged.
 */
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';
import { createMemoryGeoStore } from '../geo/memory_geo_store';
import {
  DRIVER_ONLINE_TTL_SECONDS,
  GEO_DRIVERS_KEY,
  driverOnlineKey,
  type DriverOnlineMarker,
} from '../geo/types';
import { waveDocId } from '../rides/dispatch_types';

const WORKER = 'test-worker-token-wo-xxxx';
const PICKUP = { lat: 31.52, lng: 74.35 };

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
  opts: { driverDoc?: Record<string, unknown>; user?: Record<string, unknown> } = {},
  vehicleCategory = 'easy',
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923002222222',
    displayName: 'Driver',
    role: 'driver',
    driverStatus: 'approved',
    isActive: true,
    banned: false,
    ...opts.user,
  });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    vehicle: { category: vehicleCategory },
    availabilityState: 'online',
    ...opts.driverDoc,
  });
}

function seedPricing(db: ReturnType<typeof memoryDb>, id = 'snap-1') {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.seed('pricingSnapshots', id, {
    snapshotId: id,
    recommendedFareMinor: 25000,
    offerBoundMinMinor: 15000,
    offerBoundMaxMinor: 80000,
    currency: 'PKR',
    pricingRulesVersion: 'fixture-v1',
    computedAt: new Date().toISOString(),
    expiresAt,
    inputs: { distanceKm: 5.2, durationMin: 18 },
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

function appFor(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  geoStore: ReturnType<typeof createMemoryGeoStore> | null = null,
) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
    internalWorkerToken: WORKER,
    geoStore,
  });
}

const createBody = {
  pickup: { lat: PICKUP.lat, lng: PICKUP.lng, address: 'A' },
  destination: { lat: 31.53, lng: 74.36, address: 'B' },
  city: 'lahore',
  category: 'easy',
  serviceType: 'ride',
  passengerOfferMinor: 25000,
  pricingSnapshotId: 'snap-1',
  paymentMethod: 'CASH',
  passengerCount: 1,
};

async function createRide(
  db: ReturnType<typeof memoryDb>,
  passengerId: string,
  idem: string,
  body: Record<string, unknown> = {},
) {
  return request(appFor(db, passengerId))
    .post('/v1/rides')
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idem)
    .send({ ...createBody, ...body });
}

async function createOffer(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  driverId: string,
  amountMinor: number,
  idem: string,
) {
  return request(appFor(db, driverId))
    .post(`/v1/rides/${rideId}/offers`)
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idem)
    .send({
      type: 'DRIVER_COUNTEROFFER',
      amountMinor,
      expectedRequestVersion: 1,
    });
}

function seedWomenOnlyRide(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  overrides: Record<string, unknown> = {},
) {
  const now = Date.now();
  db.seed('rides', rideId, {
    rideId,
    passengerId: 'p-wo',
    assignedDriverId: null,
    state: 'SEARCHING',
    version: 1,
    requestVersion: 1,
    category: 'easy',
    serviceType: 'ride',
    womenOnly: true,
    pickup: { ...PICKUP, address: 'Pickup A' },
    destination: { lat: 31.53, lng: 74.36, address: 'Dest B' },
    routePolyline: null,
    distanceKm: 5,
    estimatedDurationMin: 12,
    pricingSnapshotId: 'snap-1',
    recommendedFareMinor: 25000,
    passengerOfferMinor: 25000,
    agreedFareMinor: null,
    agreedOfferId: null,
    agreedFareCurrency: null,
    feePolicySnapshot: null,
    paymentMethod: 'CASH',
    paymentIntentId: null,
    passengerCount: 1,
    expiresAt: new Date(now + 15 * 60_000).toISOString(),
    assignedAt: null,
    arrivedAt: null,
    startedAt: null,
    completedAt: null,
    closedAt: null,
    cancelledBy: null,
    cancellationReason: null,
    cancellationFeeMinor: null,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    ...overrides,
  });
}

async function seedGeo(
  geoStore: ReturnType<typeof createMemoryGeoStore>,
  driverId: string,
  lng: number,
  lat: number,
) {
  await geoStore.geoadd(GEO_DRIVERS_KEY, lng, lat, driverId);
  const full: DriverOnlineMarker = {
    driverId,
    accuracy: 8,
    city: 'lahore',
    locationStreamId: 's1',
    locationSeq: 1,
    acceptedAt: new Date().toISOString(),
    lastLocationTs: Date.now(),
  };
  await geoStore.set(
    driverOnlineKey(driverId),
    JSON.stringify(full),
    DRIVER_ONLINE_TTL_SECONDS,
  );
}

describe('Women-Only rides', () => {
  it('accepts womenOnly on a ride booking and persists it', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-1', {
      womenOnly: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.womenOnly).toBe(true);
    expect(db.getDoc('rides', res.body.data.rideId)?.womenOnly).toBe(true);
  });

  it('normalizes womenOnly: false to absent (no flag written)', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-2', {
      womenOnly: false,
    });
    expect(res.status).toBe(201);
    expect(db.getDoc('rides', res.body.data.rideId)?.womenOnly).toBeUndefined();
  });

  it('rejects womenOnly on non-ride service types', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-3', {
      serviceType: 'courier',
      womenOnly: true,
      courierVehicle: 'bike',
    });
    expect(res.status).toBe(400);
  });

  it('rejects a non-boolean womenOnly', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-4', {
      womenOnly: 'yes',
    });
    expect(res.status).toBe(400);
  });

  it('open discovery: flagged woman driver sees the ride, unflagged does not', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-man');
    seedDriver(db, 'd-woman', { driverDoc: { womenOnly: true } });
    seedWomenOnlyRide(db, 'r-wo-1');
    seedWomenOnlyRide(db, 'r-normal', { womenOnly: false });

    const man = await request(appFor(db, 'd-man'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t')
      .expect(200);
    const manIds = man.body.data.rides.map(
      (r: { rideId: string }) => r.rideId,
    );
    expect(manIds).toContain('r-normal');
    expect(manIds).not.toContain('r-wo-1');

    const woman = await request(appFor(db, 'd-woman'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t')
      .expect(200);
    const womanIds = woman.body.data.rides.map(
      (r: { rideId: string }) => r.rideId,
    );
    expect(womanIds).toContain('r-wo-1');
    const item = woman.body.data.rides.find(
      (r: { rideId: string }) => r.rideId === 'r-wo-1',
    );
    expect(item.womenOnly).toBe(true);
  });

  it('offer submission: unflagged driver gets DRIVER_NOT_ELIGIBLE, flagged succeeds', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDriver(db, 'd-man');
    seedDriver(db, 'd-woman', { driverDoc: { womenOnly: true } });
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-5', {
      womenOnly: true,
    });
    expect(res.status).toBe(201);
    const rideId = res.body.data.rideId as string;

    const blocked = await createOffer(db, rideId, 'd-man', 26000, 'wo-offer-1');
    expect(blocked.status).toBe(422);
    expect(blocked.body.error?.code ?? blocked.body.error).toMatch(
      /DRIVER_NOT_ELIGIBLE/i,
    );

    const allowed = await createOffer(db, rideId, 'd-woman', 26000, 'wo-offer-2');
    expect(allowed.status).toBe(201);
    expect(allowed.body.data.driverId).toBe('d-woman');
  });

  it('offer selection re-checks the flag at assignment time', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p1');
    seedDriver(db, 'd-woman', { driverDoc: { womenOnly: true } });
    seedPricing(db);
    const res = await createRide(db, 'p1', 'wo-create-6', {
      womenOnly: true,
    });
    const rideId = res.body.data.rideId as string;
    const offer = await createOffer(db, rideId, 'd-woman', 26000, 'wo-offer-3');
    expect(offer.status).toBe(201);
    const offerId = offer.body.data.offerId as string;

    // Flag revoked between offer and selection → assignment must fail closed.
    db.seed('drivers', 'd-woman', {
      ...(db.getDoc('drivers', 'd-woman') as Record<string, unknown>),
      womenOnly: false,
    });

    const select = await request(appFor(db, 'p1'))
      .post(`/v1/rides/${rideId}/offers/${offerId}/select`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'wo-select-1')
      .send({ expectedVersion: 2 });
    expect(select.status).toBe(422);
    expect(select.body.error?.code ?? select.body.error).toMatch(
      /DRIVER_NOT_ELIGIBLE/i,
    );
  });

  it('dispatch wave invites only flagged women drivers', async () => {
    const db = memoryDb();
    const geoStore = createMemoryGeoStore();
    // 3 unflagged drivers + 2 flagged — all online near pickup.
    for (let i = 0; i < 3; i += 1) {
      seedDriver(db, `m${i}`);
      await seedGeo(geoStore, `m${i}`, PICKUP.lng + i * 0.001, PICKUP.lat);
    }
    for (let i = 0; i < 2; i += 1) {
      seedDriver(db, `w${i}`, { driverDoc: { womenOnly: true } });
      await seedGeo(
        geoStore,
        `w${i}`,
        PICKUP.lng + (10 + i) * 0.001,
        PICKUP.lat,
      );
    }
    seedWomenOnlyRide(db, 'r-wo-wave');
    const app = appFor(db, 'unused', geoStore);

    const res = await request(app)
      .post('/v1/internal/rides/r-wo-wave/dispatch-tick')
      .set('X-Ora-Worker-Token', WORKER)
      .expect(200);

    expect(res.body.data.outcome).toBe('wave_completed');
    const wave = db.getDoc('rideDispatchWaves', waveDocId('r-wo-wave', 1));
    expect(wave).toBeTruthy();
    expect(wave!.driverIds).toEqual(['w0', 'w1']);
  });

  it('invited list serializes womenOnly for the driver badge', async () => {
    const db = memoryDb();
    const geoStore = createMemoryGeoStore();
    seedDriver(db, 'w0', { driverDoc: { womenOnly: true } });
    await seedGeo(geoStore, 'w0', PICKUP.lng, PICKUP.lat);
    seedWomenOnlyRide(db, 'r-wo-invite');
    const app = appFor(db, 'unused', geoStore);

    await request(app)
      .post('/v1/internal/rides/r-wo-invite/dispatch-tick')
      .set('X-Ora-Worker-Token', WORKER)
      .expect(200);

    const res = await request(appFor(db, 'w0'))
      .get('/v1/rides/invited')
      .set('Authorization', 'Bearer t')
      .expect(200);
    const item = res.body.data.items.find(
      (i: { rideId: string }) => i.rideId === 'r-wo-invite',
    );
    expect(item).toBeTruthy();
    expect(item.womenOnly).toBe(true);
  });
});
