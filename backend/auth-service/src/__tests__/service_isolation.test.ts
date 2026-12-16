/**
 * Rides ⇄ Logistics domain isolation — proof of zero cross-domain visibility
 * across discovery, invitations, offers and acceptance, plus the offer
 * driverSnapshot, re-offer and driver-scoped offers listing.
 *
 * Local memory-fake verification only — NOT a real-Firestore/device test.
 */
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';
import { waveDocId } from '../rides/dispatch_types';

const PICKUP = { lat: 24.86, lng: 67.0 };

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
    rateLimit: { windowMs: 60_000, max: 50_000 },
  });
}

function seedDriver(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  overrides: Record<string, unknown> = {},
) {
  db.seed('users', uid, {
    uid,
    role: 'driver',
    driverStatus: 'approved',
    isActive: true,
    banned: false,
    displayName: uid,
    ...overrides,
  });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    fullName: `Driver ${uid}`,
    vehicle: {
      category: 'zip',
      make: 'Toyota',
      model: 'Corolla',
      year: 2021,
      color: 'White',
      plateNumber: 'ABC-123',
    },
    availabilityState: 'online',
    ...(overrides['driversDoc'] as Record<string, unknown> | undefined),
  });
}

function seedCargoPartner(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  vehicleType = 'van',
) {
  db.seed('users', uid, {
    uid,
    role: 'passenger',
    driverStatus: 'none',
    isActive: true,
    banned: false,
    displayName: uid,
    vendorApplications: {
      cargo: {
        status: 'approved',
        details: { vehicleType, loadCapacity: '1 – 3 tons' },
      },
    },
  });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    fullName: `Partner ${uid}`,
    vehicle: {
      category: 'van',
      make: 'Suzuki',
      model: 'Bolan',
      year: 2019,
      color: 'Grey',
      plateNumber: 'XYZ-789',
    },
    availabilityState: 'online',
  });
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
    category: 'zip',
    serviceType: 'ride',
    pickup: { ...PICKUP, address: 'Pickup A' },
    destination: { lat: 24.9, lng: 67.1, address: 'Drop B' },
    routePolyline: null,
    distanceKm: 4.2,
    estimatedDurationMin: 12,
    pricingSnapshotId: 'ps1',
    recommendedFareMinor: 50000,
    passengerOfferMinor: 45000,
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

function seedMoveRide(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  overrides: Record<string, unknown> = {},
) {
  seedRide(db, rideId, {
    category: 'move_van',
    serviceType: 'move',
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
    cargo: {
      shipmentType: 'intracity',
      destinationCity: null,
      cargoType: 'furniture',
      weightKg: 120,
      packageCount: 4,
      dimensionsCm: { lengthCm: 180, widthCm: 90, heightCm: 60 },
      description: 'Two sofas',
      senderName: 'Ali Sender',
      senderPhone: '+923001111111',
      receiverName: 'Bilal Receiver',
      receiverPhone: '+923009999999',
      fragile: true,
      heavyCargo: false,
      handlingInstructions: 'Keep upright',
    },
    ...overrides,
  });
}

function seedPricing(db: ReturnType<typeof memoryDb>) {
  db.seed('pricingSnapshots', 'ps1', {
    snapshotId: 'ps1',
    recommendedFareMinor: 50000,
    offerBoundMinMinor: 15000,
    offerBoundMaxMinor: 90000,
    currency: 'PKR',
    pricingRulesVersion: 'fixture-v1',
    computedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    inputs: { distanceKm: 4.2, durationMin: 12 },
  });
}

function seedWave(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  waveNumber: number,
  driverIds: string[],
) {
  const now = Date.now();
  db.seed('rideDispatchWaves', waveDocId(rideId, waveNumber), {
    waveId: waveDocId(rideId, waveNumber),
    rideId,
    waveNumber,
    requestVersion: 1,
    driverIds,
    radiusKm: 10,
    status: 'COMPLETED',
    correlationId: 'corr-test',
    inviteExpiresAt: new Date(now + 20_000).toISOString(),
    createdAt: new Date(now).toISOString(),
    completedAt: new Date(now).toISOString(),
  });
}

async function offerOn(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  rideId: string,
  idem: string,
  amountMinor = 45000,
) {
  return request(appFor(db, uid))
    .post(`/v1/rides/${rideId}/offers`)
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idem)
    .send({ type: 'PASSENGER_PRICE_ACCEPTED', amountMinor });
}

describe('invitation domain isolation', () => {
  it('a driver never sees invitations to logistics (move) requests', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedMoveRide(db, 'mv1');
    // Legacy/foreign wave membership — even if a wave doc wrongly includes
    // the driver, the invited list must never surface cross-domain work.
    seedWave(db, 'mv1', 1, ['d1']);
    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/invited')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
  });

  it('a logistics partner never sees invitations to normal rides', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'lp1');
    seedRide(db, 'r1');
    seedWave(db, 'r1', 1, ['lp1']);
    const res = await request(appFor(db, 'lp1'))
      .get('/v1/rides/invited')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
  });

  it('same-domain invitations still surface (move → partner, ride → driver)', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'lp1');
    seedDriver(db, 'd1');
    seedMoveRide(db, 'mv1');
    seedRide(db, 'r1');
    seedWave(db, 'mv1', 1, ['lp1']);
    seedWave(db, 'r1', 1, ['d1']);
    const partnerRes = await request(appFor(db, 'lp1'))
      .get('/v1/rides/invited')
      .set('Authorization', 'Bearer t');
    expect(partnerRes.body.data.items).toHaveLength(1);
    expect(partnerRes.body.data.items[0].rideId).toBe('mv1');
    const driverRes = await request(appFor(db, 'd1'))
      .get('/v1/rides/invited')
      .set('Authorization', 'Bearer t');
    expect(driverRes.body.data.items).toHaveLength(1);
    expect(driverRes.body.data.items[0].rideId).toBe('r1');
  });

  it('driver cannot accept a move invite — fails before any claim is written', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedMoveRide(db, 'mv1');
    seedWave(db, 'mv1', 1, ['d1']);
    const res = await request(appFor(db, 'd1'))
      .post(`/v1/rides/mv1/invites/${waveDocId('mv1', 1)}/accept`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'cross-accept-key-1');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
    // No response claim, no offer.
    let claims = 0;
    let offers = 0;
    for (const [path] of db.store.entries()) {
      if (path.startsWith('driverInviteResponses/')) claims += 1;
      if (path.startsWith('rideOffers/')) offers += 1;
    }
    expect(claims).toBe(0);
    expect(offers).toBe(0);
  });

  it('logistics partner cannot accept a ride invite — fails before any claim', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'lp1');
    seedRide(db, 'r1');
    seedWave(db, 'r1', 1, ['lp1']);
    const res = await request(appFor(db, 'lp1'))
      .post(`/v1/rides/r1/invites/${waveDocId('r1', 1)}/accept`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'cross-accept-key-2');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DRIVER_NOT_ELIGIBLE');
  });
});

describe('offer driverSnapshot', () => {
  it('carries the real driver name, rating, vehicle and photo fields', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1', {
      driversDoc: { profilePhotoUrl: 'https://img.example/p.jpg' },
    } as never);
    seedPricing(db);
    seedRide(db, 'r1');
    // Two historical ratings → average 4.5 over count 2.
    db.seed('ratings', 'rt1', {
      rideId: 'old1',
      raterId: 'px',
      ratedId: 'd1',
      ratingType: 'passenger_rates_driver',
      stars: 5,
      createdAt: new Date().toISOString(),
    });
    db.seed('ratings', 'rt2', {
      rideId: 'old2',
      raterId: 'py',
      ratedId: 'd1',
      ratingType: 'passenger_rates_driver',
      stars: 4,
      createdAt: new Date().toISOString(),
    });
    const res = await offerOn(db, 'd1', 'r1', 'snap-offer-key-1');
    expect(res.status).toBe(201);
    const snap = res.body.data.driverSnapshot as Record<string, unknown>;
    expect(snap.displayName).toBe('Driver d1');
    expect(snap.role).toBe('driver');
    expect(snap.ratingAverage).toBe(4.5);
    expect(snap.ratingCount).toBe(2);
    expect(snap.profilePhotoUrl).toBe('https://img.example/p.jpg');
    const vehicle = snap.vehicle as Record<string, unknown>;
    expect(vehicle.make).toBe('Toyota');
    expect(vehicle.model).toBe('Corolla');
    expect(vehicle.plateNumber).toBe('ABC-123');
  });

  it('rating fields are null/zero when the driver has no ratings', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    const res = await offerOn(db, 'd1', 'r1', 'snap-offer-key-2');
    expect(res.status).toBe(201);
    const snap = res.body.data.driverSnapshot as Record<string, unknown>;
    expect(snap.ratingAverage).toBeNull();
    expect(snap.ratingCount).toBe(0);
  });

  it('logistics partner offers carry role logistics_partner', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'lp1');
    seedPricing(db);
    seedMoveRide(db, 'mv1');
    const res = await offerOn(db, 'lp1', 'mv1', 'snap-offer-key-3');
    expect(res.status).toBe(201);
    const snap = res.body.data.driverSnapshot as Record<string, unknown>;
    expect(snap.role).toBe('logistics_partner');
    expect(snap.displayName).toBe('Partner lp1');
  });

  it('logistics partner vehicle photo falls back to the cargo application data', async () => {
    const db = memoryDb();
    seedCargoPartner(db, 'lp1');
    // Attach the registration-time vehicle photo + a profile avatar to the
    // application/user doc — the fields the fixed chain now persists.
    const user = db.getDoc('users', 'lp1')!;
    const apps = user.vendorApplications as Record<string, Record<string, unknown>>;
    apps.cargo = { ...apps.cargo, vehiclePhotoData: 'data:image/jpeg;base64,vehicleabc' };
    db.seed('users', 'lp1', {
      ...user,
      vendorApplications: apps,
      avatarData: 'data:image/jpeg;base64,avatarxyz',
    });
    seedPricing(db);
    seedMoveRide(db, 'mv1');
    const res = await offerOn(db, 'lp1', 'mv1', 'snap-offer-key-4');
    expect(res.status).toBe(201);
    const snap = res.body.data.driverSnapshot as Record<string, unknown>;
    expect(snap.vehiclePhotoUrl).toBe('data:image/jpeg;base64,vehicleabc');
    expect(snap.profilePhotoUrl).toBe('data:image/jpeg;base64,avatarxyz');
  });
});

describe('offer re-submission after expiry', () => {
  it('a driver can re-offer once the earlier offer has expired', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    const first = await offerOn(db, 'd1', 'r1', 'reoffer-first-key');
    expect(first.status).toBe(201);
    // Expire the stored offer in-place (read-boundary treats it EXPIRED).
    const offerId = first.body.data.offerId as string;
    const doc = db.getDoc('rideOffers', offerId)!;
    db.seed('rideOffers', offerId, {
      ...doc,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    const second = await offerOn(db, 'd1', 'r1', 'reoffer-second-key');
    expect(second.status).toBe(201);
    expect(second.body.data.status).toBe('PENDING');
  });

  it('a live pending offer still blocks duplicate submission', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    const first = await offerOn(db, 'd1', 'r1', 'dupe-first-key');
    expect(first.status).toBe(201);
    const second = await offerOn(db, 'd1', 'r1', 'dupe-second-key');
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('OFFER_ALREADY_EXISTS');
  });
});

describe('GET /v1/rides/offers/mine', () => {
  it('returns only the caller’s offers, newest first, with ride context', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedDriver(db, 'd2');
    seedPricing(db);
    seedRide(db, 'r1');
    seedRide(db, 'r2', { pickup: { ...PICKUP, address: 'Pickup C' } });
    await offerOn(db, 'd1', 'r1', 'mine-d1-r1-key');
    await offerOn(db, 'd2', 'r1', 'mine-d2-r1-key');
    await offerOn(db, 'd1', 'r2', 'mine-d1-r2-key');

    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/offers/mine')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    const offers = res.body.data.offers as Array<Record<string, unknown>>;
    expect(offers).toHaveLength(2);
    expect(offers.every((o) => o.driverId === 'd1')).toBe(true);
    // Newest first — r2 was created after r1.
    expect(offers[0].rideId).toBe('r2');
    const ride = offers[0].ride as Record<string, unknown>;
    expect(ride.serviceType).toBe('ride');
    expect(ride.assigned).toBe(false);
    expect((ride.pickup as { address: string }).address).toBe('Pickup C');
  });

  it('marks expired offers with the effective EXPIRED status', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    const created = await offerOn(db, 'd1', 'r1', 'mine-exp-key');
    const offerId = created.body.data.offerId as string;
    const doc = db.getDoc('rideOffers', offerId)!;
    db.seed('rideOffers', offerId, {
      ...doc,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/offers/mine')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    const offers = res.body.data.offers as Array<Record<string, unknown>>;
    expect(offers[0].status).toBe('EXPIRED');
  });

  it('reflects assignment on the embedded ride projection', async () => {
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    await offerOn(db, 'd1', 'r1', 'mine-assigned-key');
    const rideDoc = db.getDoc('rides', 'r1')!;
    db.seed('rides', 'r1', {
      ...rideDoc,
      assignedDriverId: 'd9',
      state: 'DRIVER_ASSIGNED',
    });
    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/offers/mine')
      .set('Authorization', 'Bearer t');
    const offers = res.body.data.offers as Array<Record<string, unknown>>;
    const ride = offers[0].ride as Record<string, unknown>;
    expect(ride.assigned).toBe(true);
    expect(ride.state).toBe('DRIVER_ASSIGNED');
  });

  it('passenger cancellation flips pending offers to EXPIRED and the embedded ride reports CANCELLED', async () => {
    // The partner app removes cancelled requests from Offers Given based on
    // this embedded state — the EXPIRED offer status left behind by the
    // cancel path (reason parent_ride_cancelled) must never be the only
    // signal available.
    const db = memoryDb();
    seedDriver(db, 'd1');
    seedPricing(db);
    seedRide(db, 'r1');
    await offerOn(db, 'd1', 'r1', 'mine-cancel-key');

    const cancelRes = await request(appFor(db, 'p1'))
      .post('/v1/rides/r1/cancel')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'mine-cancel-ride-key')
      .send({ reason: 'changed mind' });
    expect(cancelRes.status).toBe(200);

    const res = await request(appFor(db, 'd1'))
      .get('/v1/rides/offers/mine')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    const offers = res.body.data.offers as Array<Record<string, unknown>>;
    expect(offers.length).toBe(1);
    expect(offers[0].status).toBe('EXPIRED');
    const ride = offers[0].ride as Record<string, unknown>;
    expect(ride.state).toBe('CANCELLED');

    // And the cancelled request is immediately gone from open discovery.
    const open = await request(appFor(db, 'd1'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    const openRides = open.body.data.rides as Array<{ rideId: string }>;
    expect(openRides.some((r) => r.rideId === 'r1')).toBe(false);
  });

  it('passengers and unapproved callers are rejected', async () => {
    const db = memoryDb();
    db.seed('users', 'p1', {
      uid: 'p1',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    const res = await request(appFor(db, 'p1'))
      .get('/v1/rides/offers/mine')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(403);
  });
});
