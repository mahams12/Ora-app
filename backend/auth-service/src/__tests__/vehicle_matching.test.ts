import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';
import {
  CARGO_PARTNER_CLASSES,
  DRIVER_RIDE_CLASSES,
  PARTNER_MAX_ACTIVE_JOBS,
  cargoPartnerCapacityKg,
  cargoPartnerClass,
  cargoPartnerClassFromVehicleType,
  cargoPartnerServesMoveCategory,
  cargoWeightWithinCapacity,
  countPartnerActiveJobs,
  driverRideClass,
  partnerActiveWeightKg,
  parseCapacityStringToKg,
  rideCategoryServedByDriver,
} from '../rides/vehicle_matching';

// ---------------------------------------------------------------------------
// Shared seed helpers
// ---------------------------------------------------------------------------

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
  vehicleCategory: string | null,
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
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    vehicle:
      vehicleCategory == null ? {} : { category: vehicleCategory },
    availabilityState: 'online',
  });
}

function seedPartner(
  db: ReturnType<typeof memoryDb>,
  uid: string,
  vehicleType: string | null,
  details: Record<string, unknown> = {},
  overrides: Record<string, unknown> = {},
) {
  db.seed('users', uid, {
    uid,
    phoneNumber: '+923003333333',
    displayName: 'Partner',
    role: 'vendor',
    driverStatus: 'none',
    isActive: true,
    banned: false,
    vendorApplications: {
      cargo: {
        status: 'approved',
        details: {
          city: 'Lahore',
          ...(vehicleType == null ? {} : { vehicleType }),
          ...details,
        },
      },
    },
    ...overrides,
  });
  db.seed('drivers', uid, {
    driverId: uid,
    userId: uid,
    availabilityState: 'online',
  });
}

function seedPricing(
  db: ReturnType<typeof memoryDb>,
  id = 'snap-1',
  overrides: Record<string, unknown> = {},
) {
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

function appFor(db: ReturnType<typeof memoryDb>, uid: string) {
  return createApp({
    auth: authFor(uid),
    db: db as never,
    requireAppCheck: false,
    rateLimit: { windowMs: 60_000, max: 10_000 },
  });
}

const RIDE_CATEGORIES = [
  'zip',
  'trio',
  'easy',
  'breeze',
  'premium',
  'executive',
  'six_seater',
  'seven_seater',
  'van',
  'bus',
] as const;

// Granular catalogue group ids + the four legacy move_* classes — every
// value the backend accepts on a move booking.
const MOVE_CATEGORIES = [
  'bikes',
  'three_wheeler',
  'pickups',
  'vans',
  'trucks',
  'trailers',
  'specialized',
  'freight',
  'freight_air',
  'freight_rail',
  'freight_sea',
  'move_loader',
  'move_pickup',
  'move_van',
  'move_truck',
] as const;

const rideBody = (category: string, idem: string) => ({
  pickup: { lat: 24.86, lng: 67.0, address: 'A' },
  destination: { lat: 24.9, lng: 67.1, address: 'B' },
  city: 'Karachi',
  category,
  serviceType: 'ride',
  passengerOfferMinor: 25000,
  pricingSnapshotId: 'snap-1',
  paymentMethod: 'CASH',
  passengerCount: 1,
});

function moveBody(
  category: string,
  weightKg: number,
  idem: string,
  passengerOfferMinor = 471000,
) {
  return {
    serviceType: 'move',
    category,
    pricingSnapshotId: 'snap-move',
    passengerOfferMinor,
    paymentMethod: 'CASH',
    pickup: { lat: 31.47, lng: 74.27, address: 'Izmir Town, Lahore' },
    destination: { lat: 31.53, lng: 74.35, address: 'Paragon City, Lahore' },
    city: 'Lahore',
    cargo: {
      shipmentType: 'intracity',
      cargoType: 'furniture',
      weightKg,
      packageCount: 1,
      dimensionsCm: { lengthCm: 100, widthCm: 60, heightCm: 80 },
      description: 'Cargo',
      senderName: 'S',
      senderPhone: '+923001111111',
      receiverName: 'R',
      receiverPhone: '+923009999999',
      deliveryTime: { preference: 'within_12h' },
      photos: [],
    },
  };
}

function seedMovePricing(db: ReturnType<typeof memoryDb>) {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.seed('pricingSnapshots', 'snap-move', {
    snapshotId: 'snap-move',
    recommendedFareMinor: 471000,
    offerBoundMinMinor: 200000,
    offerBoundMaxMinor: 900000,
    currency: 'PKR',
    pricingRulesVersion: 'fixture-v1',
    computedAt: new Date().toISOString(),
    expiresAt,
    inputs: { distanceKm: 29.7, durationMin: 52 },
  });
}

async function createRide(
  db: ReturnType<typeof memoryDb>,
  passengerId: string,
  body: Record<string, unknown>,
  idem: string,
) {
  const res = await request(appFor(db, passengerId))
    .post('/v1/rides')
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idemKey(idem))
    .send(body);
  expect(res.status).toBe(201);
  return res.body.data as { rideId: string; version: number; state: string };
}

function idemKey(idem: string): string {
  return idem.length >= 8 ? idem : `${idem}-pad-key`;
}

async function submitOffer(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  offererId: string,
  amountMinor: number,
  idem: string,
) {
  return request(appFor(db, offererId))
    .post(`/v1/rides/${rideId}/offers`)
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idemKey(idem))
    .send({
      type: 'DRIVER_COUNTEROFFER',
      amountMinor,
      expectedRequestVersion: 1,
    });
}

async function selectOffer(
  db: ReturnType<typeof memoryDb>,
  rideId: string,
  offerId: string,
  passengerId: string,
  expectedVersion: number,
) {
  return request(appFor(db, passengerId))
    .post(`/v1/rides/${rideId}/offers/${offerId}/select`)
    .set('Authorization', 'Bearer t')
    .set('Idempotency-Key', idemKey(`sel-${rideId}-${offerId}-${expectedVersion}`))
    .send({ expectedVersion });
}

// ---------------------------------------------------------------------------
// 1. Rides matrix — pure function, every combination
// ---------------------------------------------------------------------------

describe('rides vehicle matrix (pure)', () => {
  // Approved matrix:
  // zip→zip, trio→trio, easy→{easy,breeze}, breeze→{breeze,premium},
  // premium→{premium,breeze}, executive→executive,
  // six_seater/seven_seater/van→{six_seater,seven_seater,van} (pooled),
  // bus→bus
  const EXPECTED: Record<string, readonly string[]> = {
    zip: ['zip'],
    trio: ['trio'],
    easy: ['easy', 'breeze'],
    breeze: ['breeze', 'premium'],
    premium: ['premium', 'breeze'],
    executive: ['executive'],
    six_seater: ['six_seater', 'seven_seater', 'van'],
    seven_seater: ['six_seater', 'seven_seater', 'van'],
    van: ['six_seater', 'seven_seater', 'van'],
    bus: ['bus'],
  };

  it('covers every driver class × every request category', () => {
    for (const driverClass of DRIVER_RIDE_CLASSES) {
      for (const requestCategory of RIDE_CATEGORIES) {
        const expected = EXPECTED[driverClass].includes(requestCategory);
        expect(
          rideCategoryServedByDriver(driverClass, requestCategory),
          `${driverClass} vs ${requestCategory}`,
        ).toBe(expected);
      }
    }
  });

  it('rejects unknown request categories even for permissive classes', () => {
    for (const driverClass of DRIVER_RIDE_CLASSES) {
      expect(rideCategoryServedByDriver(driverClass, 'xl')).toBe(false);
      expect(rideCategoryServedByDriver(driverClass, 'economy')).toBe(false);
      expect(rideCategoryServedByDriver(driverClass, '')).toBe(false);
    }
  });

  it('fails closed on missing/unknown driver classes', () => {
    expect(rideCategoryServedByDriver(null, 'easy')).toBe(false);
    expect(driverRideClass(null)).toBeNull();
    expect(driverRideClass({})).toBeNull();
    expect(driverRideClass({ vehicle: {} })).toBeNull();
    expect(driverRideClass({ vehicle: { category: 'economy' } })).toBeNull();
    expect(driverRideClass({ vehicle: { category: 'car' } })).toBeNull();
    expect(driverRideClass({ vehicle: { type: 'zip' } })).toBe('zip');
    expect(driverRideClass({ vehicle: { category: 'trio' } })).toBe('trio');
  });
});

// ---------------------------------------------------------------------------
// 2. Logistics matrix — pure function, every combination
// ---------------------------------------------------------------------------

describe('logistics vehicle matrix (pure)', () => {
  // Approved matrix in granular request-group space, plus the legacy
  // move_* categories each partner class may still serve (legacy ids
  // resolve to their implied group sets — never reinterpreted).
  const EXPECTED: Record<string, readonly string[]> = {
    bikes: ['bikes', 'three_wheeler', 'move_loader'],
    three_wheeler: ['bikes', 'three_wheeler', 'move_loader'],
    pickups: ['three_wheeler', 'pickups', 'move_loader', 'move_pickup'],
    vans: ['pickups', 'vans', 'move_pickup', 'move_van'],
    trucks: [
      'pickups',
      'vans',
      'trucks',
      'move_pickup',
      'move_van',
      'move_truck',
    ],
    trailers: [
      'pickups',
      'vans',
      'trucks',
      'trailers',
      'move_pickup',
      'move_van',
      'move_truck',
    ],
    specialized: ['specialized', 'move_truck'],
    freight: ['freight', 'freight_air', 'freight_rail', 'freight_sea'],
  };

  it('covers every partner class × every move category', () => {
    for (const partnerClass of CARGO_PARTNER_CLASSES) {
      for (const category of [...MOVE_CATEGORIES, 'move_heavy', '']) {
        const expected = EXPECTED[partnerClass].includes(category);
        expect(
          cargoPartnerServesMoveCategory(partnerClass, category),
          `${partnerClass} vs ${category}`,
        ).toBe(expected);
      }
    }
  });

  it('fails closed on null/unknown partner class and request category', () => {
    expect(cargoPartnerServesMoveCategory(null, 'move_van')).toBe(false);
    expect(cargoPartnerServesMoveCategory('vans' as never, 'move_van')).toBe(
      true,
    );
    for (const cls of CARGO_PARTNER_CLASSES) {
      expect(cargoPartnerServesMoveCategory(cls, 'not_a_category')).toBe(false);
    }
  });

  it('maps vehicleType labels to partner classes; unknown → null', () => {
    expect(cargoPartnerClassFromVehicleType('Loader Rickshaw')).toBe(
      'three_wheeler',
    );
    expect(cargoPartnerClassFromVehicleType('Cargo Van')).toBe('vans');
    expect(cargoPartnerClassFromVehicleType('Truck / Lorry')).toBe('trucks');
    expect(cargoPartnerClassFromVehicleType('Trailer')).toBe('trailers');
    expect(cargoPartnerClassFromVehicleType('Container Truck')).toBe(
      'trailers',
    );
    expect(cargoPartnerClassFromVehicleType('Shehzore')).toBe('pickups');
    expect(cargoPartnerClassFromVehicleType('Bicycle')).toBe('bikes');
    expect(cargoPartnerClassFromVehicleType('Helicopter')).toBeNull();
    expect(cargoPartnerClassFromVehicleType('')).toBeNull();
    expect(cargoPartnerClassFromVehicleType(null)).toBeNull();
    expect(cargoPartnerClassFromVehicleType(undefined)).toBeNull();
  });

  it('reads partner class from users doc; canonical vehicleClass wins', () => {
    const doc = {
      vendorApplications: {
        cargo: {
          status: 'approved',
          details: { vehicleType: 'Cargo Van' },
        },
      },
    };
    expect(cargoPartnerClass(doc)).toBe('vans');
    const canonical = {
      vendorApplications: {
        cargo: {
          status: 'approved',
          details: { vehicleType: 'Cargo Van', vehicleClass: 'trucks' },
        },
      },
    };
    expect(cargoPartnerClass(canonical)).toBe('trucks');
    const unknown = {
      vendorApplications: {
        cargo: {
          status: 'approved',
          details: { vehicleType: 'Hovercraft' },
        },
      },
    };
    expect(cargoPartnerClass(unknown)).toBeNull();
    expect(cargoPartnerClass({})).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 3. Capacity parsing + weight validation (pure)
// ---------------------------------------------------------------------------

describe('cargo capacity parsing', () => {
  it('parses capacity display strings to kg upper bounds', () => {
    expect(parseCapacityStringToKg('Under 1 ton')).toBe(1000);
    expect(parseCapacityStringToKg('1 – 3 tons')).toBe(3000);
    expect(parseCapacityStringToKg('3-5 tons')).toBe(5000);
    expect(parseCapacityStringToKg('5–10 tons')).toBe(10000);
    expect(parseCapacityStringToKg('10+ tons')).toBe(10000);
    expect(parseCapacityStringToKg('500kg')).toBe(500);
    expect(parseCapacityStringToKg('2 tons')).toBe(2000);
    expect(parseCapacityStringToKg('250 kg')).toBe(250);
    expect(parseCapacityStringToKg('unlimited')).toBeNull();
    expect(parseCapacityStringToKg('')).toBeNull();
    expect(parseCapacityStringToKg('abc')).toBeNull();
  });

  it('reads capacityKg numeric first, then display strings', () => {
    const base = (details: Record<string, unknown>) => ({
      vendorApplications: { cargo: { status: 'approved', details } },
    });
    expect(cargoPartnerCapacityKg(base({ capacityKg: 7500 }))).toBe(7500);
    expect(cargoPartnerCapacityKg(base({ capacityKg: -5 }))).toBeNull();
    expect(cargoPartnerCapacityKg(base({ loadCapacity: '3–5 tons' }))).toBe(
      5000,
    );
    expect(
      cargoPartnerCapacityKg(base({ vehicleCapacity: 'Under 1 ton' })),
    ).toBe(1000);
    expect(cargoPartnerCapacityKg(base({ loadCapacity: 'junk' }))).toBeNull();
    expect(cargoPartnerCapacityKg(base({}))).toBeNull();
    expect(cargoPartnerCapacityKg({})).toBeNull();
  });

  it('weight at/below/above capacity; missing fails closed', () => {
    expect(cargoWeightWithinCapacity(1000, 1000)).toBe(true); // exactly at
    expect(cargoWeightWithinCapacity(1000, 999)).toBe(true); // below
    expect(cargoWeightWithinCapacity(1000, 1001)).toBe(false); // above
    expect(cargoWeightWithinCapacity(null, 100)).toBe(false); // no capacity
    expect(cargoWeightWithinCapacity(1000, null)).toBe(false); // no weight
    expect(cargoWeightWithinCapacity(1000, undefined)).toBe(false);
    expect(cargoWeightWithinCapacity(1000, Number.NaN)).toBe(false);
    expect(cargoWeightWithinCapacity(1000, -5)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 4. Partner concurrent-job cap + cumulative weight (pure + store-level)
// ---------------------------------------------------------------------------

describe('partner concurrent-job cap', () => {
  function seedActiveRide(
    db: ReturnType<typeof memoryDb>,
    rideId: string,
    partnerUid: string,
    state: string,
    weightKg?: number,
  ) {
    db.seed('rides', rideId, {
      rideId,
      passengerId: 'p-x',
      assignedDriverId: partnerUid,
      state,
      serviceType: 'move',
      category: 'move_van',
      ...(weightKg != null
        ? { cargo: { weightKg } }
        : {}),
      version: 3,
      requestVersion: 1,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  it('cap is 4 active jobs for every partner class', () => {
    expect(PARTNER_MAX_ACTIVE_JOBS).toBe(4);
  });

  it('counts active jobs; terminal state frees the slot', async () => {
    const db = memoryDb();
    const partner = 'tp-1';
    for (let i = 0; i < 3; i++) {
      seedActiveRide(db, `r-act-${i}`, partner, 'DRIVER_EN_ROUTE');
    }
    expect(await countPartnerActiveJobs(db as never, partner)).toBe(3);
    seedActiveRide(db, 'r-act-3', partner, 'DRIVER_ARRIVED');
    expect(await countPartnerActiveJobs(db as never, partner)).toBe(4);
    // Terminal state releases the slot.
    db.seed('rides', 'r-act-0', {
      ...db.getDoc('rides', 'r-act-0'),
      state: 'RIDE_COMPLETED',
    });
    expect(await countPartnerActiveJobs(db as never, partner)).toBe(3);
    // Non-active states never counted.
    seedActiveRide(db, 'r-term', partner, 'CANCELLED');
    seedActiveRide(db, 'r-search', partner, 'SEARCHING');
    expect(await countPartnerActiveJobs(db as never, partner)).toBe(3);
  });

  it('sums cargo weight across active jobs only', async () => {
    const db = memoryDb();
    const partner = 'tp-w';
    seedActiveRide(db, 'w-1', partner, 'DRIVER_EN_ROUTE', 12000);
    seedActiveRide(db, 'w-2', partner, 'RIDE_STARTED', 5000);
    seedActiveRide(db, 'w-term', partner, 'RIDE_COMPLETED', 9000);
    seedActiveRide(db, 'w-none', partner, 'DRIVER_ASSIGNED'); // no cargo
    expect(await partnerActiveWeightKg(db as never, partner)).toBe(17000);
  });
});

// ---------------------------------------------------------------------------
// 5. Rides matrix — end-to-end offer submission + discovery
// ---------------------------------------------------------------------------

describe('rides matching end-to-end', () => {
  async function setupRideWithCategory(
    db: ReturnType<typeof memoryDb>,
    category: string,
    passengerId = 'p1',
  ) {
    seedPassenger(db, passengerId);
    seedPricing(db);
    return createRide(db, passengerId, rideBody(category, `c-${category}`), `idem-${category}-${passengerId}`);
  }

  it('rejects a zip driver offering on a breeze request; accepts on zip', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-zip', 'zip');
    const breeze = await setupRideWithCategory(db, 'breeze', 'p-breeze');
    const res = await submitOffer(db, breeze.rideId, 'd-zip', 25000, 'o-zip-breeze');
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('DRIVER_VEHICLE_MISMATCH');

    const zip = await setupRideWithCategory(db, 'zip', 'p-zip');
    const ok = await submitOffer(db, zip.rideId, 'd-zip', 25000, 'o-zip-zip');
    expect(ok.status).toBe(201);
  });

  it('easy driver serves easy + breeze but not premium/executive', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-easy', 'easy');
    for (const [category, expectOk] of [
      ['easy', true],
      ['breeze', true],
      ['premium', false],
      ['executive', false],
      ['zip', false],
      ['trio', false],
    ] as const) {
      const ride = await setupRideWithCategory(db, category, `p-${category}`);
      const res = await submitOffer(
        db,
        ride.rideId,
        'd-easy',
        25000,
        `o-easy-${category}`,
      );
      expect(res.status, `easy vs ${category}`).toBe(expectOk ? 201 : 422);
      if (!expectOk) {
        expect(res.body.error?.code ?? res.body.code).toBe(
          'DRIVER_VEHICLE_MISMATCH',
        );
      }
    }
  });

  it('breeze/premium serve each other plus premium/AC per matrix', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-breeze', 'breeze');
    seedDriver(db, 'd-premium', 'premium');
    seedDriver(db, 'd-exec', 'executive');

    // breeze → breeze + premium
    for (const [category, expectOk] of [
      ['breeze', true],
      ['premium', true],
      ['easy', false],
      ['executive', false],
    ] as const) {
      const ride = await setupRideWithCategory(db, category, `pb-${category}`);
      const res = await submitOffer(
        db,
        ride.rideId,
        'd-breeze',
        25000,
        `o-bz-${category}`,
      );
      expect(res.status, `breeze vs ${category}`).toBe(expectOk ? 201 : 422);
    }

    // premium → premium + breeze
    for (const [category, expectOk] of [
      ['premium', true],
      ['breeze', true],
      ['executive', false],
      ['easy', false],
    ] as const) {
      const ride = await setupRideWithCategory(db, category, `pp-${category}`);
      const res = await submitOffer(
        db,
        ride.rideId,
        'd-premium',
        25000,
        `o-pr-${category}`,
      );
      expect(res.status, `premium vs ${category}`).toBe(expectOk ? 201 : 422);
    }

    // executive → executive only
    for (const [category, expectOk] of [
      ['executive', true],
      ['premium', false],
      ['breeze', false],
    ] as const) {
      const ride = await setupRideWithCategory(db, category, `pe-${category}`);
      const res = await submitOffer(
        db,
        ride.rideId,
        'd-exec',
        25000,
        `o-ex-${category}`,
      );
      expect(res.status, `executive vs ${category}`).toBe(expectOk ? 201 : 422);
    }
  });

  it('driver with no registered vehicle class cannot offer on any ride', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-none', null);
    const ride = await setupRideWithCategory(db, 'easy', 'p-none');
    const res = await submitOffer(db, ride.rideId, 'd-none', 25000, 'o-none');
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('DRIVER_VEHICLE_MISMATCH');
  });

  it('open discovery hides non-matching categories from the driver', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-zip2', 'zip');
    seedPassenger(db, 'p-disc');
    seedPricing(db);
    seedPassenger(db, 'p-disc2');
    const zipRide = await createRide(
      db,
      'p-disc',
      rideBody('zip', 'disc-zip'),
      'idem-disc-zip',
    );
    const breezeRide = await createRide(
      db,
      'p-disc2',
      rideBody('breeze', 'disc-breeze'),
      'idem-disc-breeze',
    );
    const res = await request(appFor(db, 'd-zip2'))
      .get('/v1/rides/open')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    const ids = res.body.data.rides.map((r: { rideId: string }) => r.rideId);
    expect(ids).toContain(zipRide.rideId);
    expect(ids).not.toContain(breezeRide.rideId);
  });

  it('selectOffer re-validates the class at acceptance', async () => {
    const db = memoryDb();
    seedDriver(db, 'd-mut', 'easy');
    const ride = await setupRideWithCategory(db, 'breeze', 'p-mut');
    const offer = await submitOffer(db, ride.rideId, 'd-mut', 25000, 'o-mut');
    expect(offer.status).toBe(201);
    const offerId = offer.body.data.offerId as string;
    // Driver's registered class changes after offering → acceptance fails.
    db.seed('drivers', 'd-mut', {
      driverId: 'd-mut',
      userId: 'd-mut',
      vehicle: { category: 'zip' },
      availabilityState: 'online',
    });
    const rideDoc = db.getDoc('rides', ride.rideId)!;
    const res = await selectOffer(
      db,
      ride.rideId,
      offerId,
      'p-mut',
      rideDoc.version as number,
    );
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('DRIVER_VEHICLE_MISMATCH');
  });
});

// ---------------------------------------------------------------------------
// 6. Logistics matching end-to-end — offer submit + select + capacity
// ---------------------------------------------------------------------------

describe('logistics matching end-to-end', () => {
  async function setupMoveRide(
    db: ReturnType<typeof memoryDb>,
    category: string,
    weightKg: number,
    passengerId: string,
  ) {
    seedPassenger(db, passengerId);
    seedMovePricing(db);
    return createRide(
      db,
      passengerId,
      moveBody(category, weightKg, `mv-${category}-${passengerId}`),
      `idem-mv-${category}-${passengerId}`,
    );
  }

  it('partner class matrix enforced at offer submission', async () => {
    const db = memoryDb();
    seedPartner(db, 'p-bikes', 'Bicycle', { capacityKg: 100 });
    seedPartner(db, 'p-pickup', 'Shehzore', { capacityKg: 1500 });
    seedPartner(db, 'p-van', 'Cargo Van', { capacityKg: 10000 });
    seedPartner(db, 'p-truck', 'Truck / Lorry', { capacityKg: 10000 });
    seedPartner(db, 'p-trailer', 'Trailer', { capacityKg: 20000 });
    seedPartner(db, 'p-spec', 'Forklift', { capacityKg: 12000 });
    seedPartner(db, 'p-freight', 'Sea Freight', { capacityKg: 50000 });

    const rideLoader = await setupMoveRide(db, 'move_loader', 50, 'pa');
    const ridePickup = await setupMoveRide(db, 'move_pickup', 800, 'pb');
    const rideVan = await setupMoveRide(db, 'move_van', 1200, 'pc');
    const rideTruck = await setupMoveRide(db, 'move_truck', 8000, 'pd');

    const cases: Array<[string, string, number]> = [
      // [partner, rideId, expectedStatus] — legacy move_* categories
      // resolve to their implied group sets, then intersect the
      // FINAL partner matrix.
      ['p-bikes', rideLoader.rideId, 201], // bikes → move_loader
      ['p-bikes', ridePickup.rideId, 422], // bikes ✗ pickup
      // pickups → pickups + three_wheeler: move_loader resolves to
      // {bikes, three_wheeler} so it matches via three_wheeler;
      // move_van {vans} does not.
      ['p-pickup', rideLoader.rideId, 201],
      ['p-pickup', ridePickup.rideId, 201],
      ['p-pickup', rideVan.rideId, 422],
      ['p-pickup', rideTruck.rideId, 422],
      ['p-van', rideVan.rideId, 201],
      ['p-van', rideTruck.rideId, 422], // vans ✗ move_truck now
      ['p-van', ridePickup.rideId, 201], // vans → pickups
      // trucks → trucks + vans + pickups
      ['p-truck', rideTruck.rideId, 201],
      ['p-truck', rideVan.rideId, 201], // trucks → van
      ['p-truck', ridePickup.rideId, 201], // trucks → pickups
      ['p-truck', rideLoader.rideId, 422],
      // trailers → trailers + trucks + vans + pickups
      ['p-trailer', rideVan.rideId, 201],
      ['p-trailer', rideTruck.rideId, 201],
      ['p-trailer', ridePickup.rideId, 201], // trailers → pickups
      ['p-trailer', rideLoader.rideId, 422], // trailers ✗ loader level
      // Legacy move_truck resolves to {trucks, trailers, specialized} —
      // a specialized partner may serve it (backward compatibility),
      // freight never can.
      ['p-spec', rideTruck.rideId, 201],
      ['p-freight', rideTruck.rideId, 422],
    ];
    for (const [partner, rideId, expected] of cases) {
      const res = await submitOffer(
        db,
        rideId,
        partner,
        471000,
        `o-${partner}-${rideId.slice(0, 8)}`,
      );
      expect(res.status, `${partner} on ${rideId}`).toBe(expected);
      if (expected === 422) {
        expect(res.body.error?.code ?? res.body.code).toBe(
          'DRIVER_VEHICLE_MISMATCH',
        );
      }
    }
  });

  it('rejects weight above capacity, accepts at/below', async () => {
    const db = memoryDb();
    seedPartner(db, 'p-cap', 'Cargo Van', { loadCapacity: '1–3 tons' }); // 3000kg
    const under = await setupMoveRide(db, 'move_van', 2500, 'pw1');
    const atCap = await setupMoveRide(db, 'move_van', 3000, 'pw2');
    const over = await setupMoveRide(db, 'move_van', 3001, 'pw3');

    for (const [ride, expected] of [
      [under, 201],
      [atCap, 201],
      [over, 422],
    ] as const) {
      const res = await submitOffer(
        db,
        ride.rideId,
        'p-cap',
        471000,
        `o-cap-${ride.rideId.slice(-4)}`,
      );
      expect(res.status).toBe(expected);
      if (expected === 422) {
        expect(res.body.error?.code ?? res.body.code).toBe('CAPACITY_EXCEEDED');
      }
    }
  });

  it('fails closed when capacity is missing or unparseable', async () => {
    const db = memoryDb();
    seedPartner(db, 'p-nocap', 'Cargo Van', {}); // no capacity fields
    seedPartner(db, 'p-badcap', 'Cargo Van', { loadCapacity: 'unlimited' });
    const ride = await setupMoveRide(db, 'move_van', 10, 'pnocap');
    const ride2 = await setupMoveRide(db, 'move_van', 10, 'pbadcap');

    for (const [partner, rideId, idem] of [
      ['p-nocap', ride.rideId, 'o-nocap'],
      ['p-badcap', ride2.rideId, 'o-badcap'],
    ] as const) {
      const res = await submitOffer(db, rideId, partner, 471000, idem);
      expect(res.status).toBe(422);
      expect(res.body.error?.code ?? res.body.code).toBe('CAPACITY_EXCEEDED');
    }
  });

  it('fails closed when cargo weight is missing on the request', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p-nowt');
    seedMovePricing(db);
    seedPartner(db, 'p-w', 'Cargo Van', { capacityKg: 3000 });
    const ride = await createRide(
      db,
      'p-nowt',
      moveBody('move_van', 100, 'nowt'),
      'idem-nowt',
    );
    // Simulate a legacy/seeded request whose manifest lacks weightKg.
    const doc = db.getDoc('rides', ride.rideId)!;
    const cargo = { ...(doc.cargo as Record<string, unknown>) };
    delete cargo.weightKg;
    db.seed('rides', ride.rideId, { ...doc, cargo });
    const res = await submitOffer(db, ride.rideId, 'p-w', 471000, 'o-nowt');
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('CAPACITY_EXCEEDED');
  });

  it('selectOffer re-validates capacity — registration change after offer fails', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p-sel');
    seedMovePricing(db);
    seedPartner(db, 'p-sel', 'Cargo Van', { capacityKg: 3000 });
    const ride = await createRide(
      db,
      'p-sel',
      moveBody('move_van', 2900, 'sel'),
      'idem-sel',
    );
    const offer = await submitOffer(db, ride.rideId, 'p-sel', 471000, 'o-sel');
    expect(offer.status).toBe(201);
    const offerId = offer.body.data.offerId as string;
    // Capacity removed after the offer was placed.
    seedPartner(db, 'p-sel', 'Cargo Van', {});
    const rideDoc = db.getDoc('rides', ride.rideId)!;
    const res = await selectOffer(
      db,
      ride.rideId,
      offerId,
      'p-sel',
      rideDoc.version as number,
    );
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('CAPACITY_EXCEEDED');
  });

  it('move discovery hides requests the partner cannot serve', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p-md');
    seedMovePricing(db);
    seedPartner(db, 'p-md-pickup', 'Cargo Van', { capacityKg: 1500 });
    seedPassenger(db, 'p-md2');
    const vanRide = await createRide(
      db,
      'p-md',
      moveBody('move_van', 1000, 'md-van'),
      'idem-md-van',
    );
    const loaderRide = await createRide(
      db,
      'p-md2',
      moveBody('move_loader', 50, 'md-loader'),
      'idem-md-loader',
    );
    const res = await request(appFor(db, 'p-md-pickup'))
      .get('/v1/rides/open')
      .query({ serviceType: 'move' })
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    const ids = res.body.data.rides.map((r: { rideId: string }) => r.rideId);
    // vans serve move_van + pickups-level requests, not move_loader
    expect(ids).toContain(vanRide.rideId);
    expect(ids).not.toContain(loaderRide.rideId);
  });

  it('specialized/freight partners see only their own request categories', async () => {
    const db = memoryDb();
    seedPassenger(db, 'p-sf');
    seedPassenger(db, 'p-sf2');
    seedPassenger(db, 'p-sf3');
    seedMovePricing(db);
    seedPartner(db, 'p-spec2', 'Forklift', { capacityKg: 5000 });
    seedPartner(db, 'p-freight2', 'Sea Freight', { capacityKg: 50000 });
    const trucksRide = await createRide(
      db,
      'p-sf',
      moveBody('trucks', 4000, 'sf-trucks'),
      'idem-sf-trucks',
    );
    const specRide = await createRide(
      db,
      'p-sf2',
      moveBody('specialized', 4000, 'sf-spec'),
      'idem-sf-spec',
    );
    const freightRide = await createRide(
      db,
      'p-sf3',
      moveBody('freight', 20000, 'sf-freight'),
      'idem-sf-freight',
    );

    const specRes = await request(appFor(db, 'p-spec2'))
      .get('/v1/rides/open')
      .query({ serviceType: 'move' })
      .set('Authorization', 'Bearer t');
    expect(specRes.status).toBe(200);
    const specIds = specRes.body.data.rides.map(
      (r: { rideId: string }) => r.rideId,
    );
    expect(specIds).toContain(specRide.rideId);
    expect(specIds).not.toContain(trucksRide.rideId);
    expect(specIds).not.toContain(freightRide.rideId);

    const freightRes = await request(appFor(db, 'p-freight2'))
      .get('/v1/rides/open')
      .query({ serviceType: 'move' })
      .set('Authorization', 'Bearer t');
    expect(freightRes.status).toBe(200);
    const freightIds = freightRes.body.data.rides.map(
      (r: { rideId: string }) => r.rideId,
    );
    expect(freightIds).toContain(freightRide.rideId);
    expect(freightIds).not.toContain(specRide.rideId);
    expect(freightIds).not.toContain(trucksRide.rideId);
  });

  it('granular move categories enforced end-to-end at offer submission', async () => {
    const db = memoryDb();
    seedPartner(db, 'g-bikes', 'Bicycle', { capacityKg: 100 });
    seedPartner(db, 'g-3w', 'Loader Rickshaw', { capacityKg: 500 });
    seedPartner(db, 'g-pickup', 'Shehzore', { capacityKg: 1500 });
    seedPartner(db, 'g-van', 'Cargo Van', { capacityKg: 3000 });
    seedPartner(db, 'g-truck', 'Truck / Lorry', { capacityKg: 10000 });
    seedPartner(db, 'g-trailer', 'Container Truck', { capacityKg: 25000 });
    seedPartner(db, 'g-spec', 'Concrete Mixer', { capacityKg: 8000 });
    seedPartner(db, 'g-freight', 'Cargo Ship', { capacityKg: 100000 });

    const groups = [
      'bikes',
      'three_wheeler',
      'pickups',
      'vans',
      'trucks',
      'trailers',
      'specialized',
      'freight',
    ] as const;
    const rides = new Map<string, string>();
    for (const [i, g] of groups.entries()) {
      const ride = await setupMoveRide(db, g, 100, `pg${i}`);
      rides.set(g, ride.rideId);
    }

    const cases: Array<[string, string, number]> = [
      // FINAL MATRIX — bikes → bikes + three_wheeler
      ['g-bikes', 'bikes', 201],
      ['g-bikes', 'three_wheeler', 201],
      ['g-bikes', 'pickups', 422],
      ['g-bikes', 'vans', 422],
      ['g-bikes', 'trucks', 422],
      ['g-bikes', 'trailers', 422],
      ['g-bikes', 'specialized', 422],
      ['g-bikes', 'freight', 422],
      // three_wheeler → bikes + three_wheeler
      ['g-3w', 'bikes', 201],
      ['g-3w', 'three_wheeler', 201],
      ['g-3w', 'pickups', 422],
      ['g-3w', 'vans', 422],
      ['g-3w', 'trucks', 422],
      ['g-3w', 'trailers', 422],
      // pickups (Pickup & Light Container) → pickups + three_wheeler
      ['g-pickup', 'pickups', 201],
      ['g-pickup', 'three_wheeler', 201],
      ['g-pickup', 'bikes', 422],
      ['g-pickup', 'vans', 422],
      ['g-pickup', 'trucks', 422],
      ['g-pickup', 'trailers', 422],
      // vans (Vans & Mini Trucks) → vans + pickups
      ['g-van', 'vans', 201],
      ['g-van', 'pickups', 201],
      ['g-van', 'trucks', 422],
      ['g-van', 'three_wheeler', 422],
      ['g-van', 'bikes', 422],
      ['g-van', 'trailers', 422],
      ['g-van', 'specialized', 422],
      // trucks (Medium & Heavy Trucks) → trucks + vans + pickups
      ['g-truck', 'trucks', 201],
      ['g-truck', 'vans', 201],
      ['g-truck', 'pickups', 201],
      ['g-truck', 'trailers', 422],
      ['g-truck', 'three_wheeler', 422],
      ['g-truck', 'bikes', 422],
      ['g-truck', 'specialized', 422],
      // trailers (Trailers & Containers) → trailers + trucks + vans +
      // pickups — trailers requests are valid and trailer-only
      ['g-trailer', 'trailers', 201],
      ['g-trailer', 'trucks', 201],
      ['g-trailer', 'vans', 201],
      ['g-trailer', 'pickups', 201],
      ['g-trailer', 'three_wheeler', 422],
      ['g-trailer', 'bikes', 422],
      ['g-trailer', 'specialized', 422],
      ['g-trailer', 'freight', 422],
      // specialized → specialized only
      ['g-spec', 'specialized', 201],
      ['g-spec', 'trucks', 422],
      ['g-spec', 'trailers', 422],
      ['g-spec', 'vans', 422],
      // freight → freight only
      ['g-freight', 'freight', 201],
      ['g-freight', 'trucks', 422],
      ['g-freight', 'trailers', 422],
      ['g-freight', 'specialized', 422],
    ];
    for (const [partner, group, expected] of cases) {
      const res = await submitOffer(
        db,
        rides.get(group)!,
        partner,
        471000,
        `o-g-${partner}-${group}`,
      );
      expect(res.status, `${partner} on ${group}`).toBe(expected);
      if (expected === 422) {
        expect(res.body.error?.code ?? res.body.code).toBe(
          'DRIVER_VEHICLE_MISMATCH',
        );
      }
    }
  });
});

// ---------------------------------------------------------------------------
// 7. Trailer concurrency — atomic cap at acceptance
// ---------------------------------------------------------------------------

describe('trailer partner concurrent acceptance cap', () => {
  function seedActiveAssignedRide(
    db: ReturnType<typeof memoryDb>,
    rideId: string,
    partnerUid: string,
    state: string,
    weightKg?: number,
  ) {
    db.seed('rides', rideId, {
      rideId,
      passengerId: `px-${rideId}`,
      assignedDriverId: partnerUid,
      state,
      serviceType: 'move',
      category: 'move_truck',
      ...(weightKg != null ? { cargo: { weightKg } } : {}),
      version: 3,
      requestVersion: 1,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  it('5th active trailer booking is impossible; terminal state frees slot', async () => {
    const db = memoryDb();
    seedPartner(db, 'tp', 'Trailer', { capacityKg: 20000 });
    seedMovePricing(db);

    // Partner places an offer on a fresh request while at 0 active jobs.
    seedPassenger(db, 'pt');
    const ride = await createRide(
      db,
      'pt',
      moveBody('move_truck', 5000, 'tc-main'),
      'idem-tc-main',
    );
    const offer = await submitOffer(db, ride.rideId, 'tp', 471000, 'o-tc-main');
    expect(offer.status).toBe(201);
    const offerId = offer.body.data.offerId as string;

    // Partner now holds 4 active jobs → selection must fail.
    for (let i = 0; i < PARTNER_MAX_ACTIVE_JOBS; i++) {
      seedActiveAssignedRide(db, `tc-act-${i}`, 'tp', 'DRIVER_EN_ROUTE');
    }
    let rideDoc = db.getDoc('rides', ride.rideId)!;
    let res = await selectOffer(
      db,
      ride.rideId,
      offerId,
      'pt',
      rideDoc.version as number,
    );
    expect(res.status).toBe(409);
    expect(res.body.error?.code ?? res.body.code).toBe('JOB_LIMIT_REACHED');

    // Partner cannot even submit a NEW offer while at the cap.
    seedPassenger(db, 'pt2');
    const ride2 = await createRide(
      db,
      'pt2',
      moveBody('move_truck', 5000, 'tc-second'),
      'idem-tc-second',
    );
    const offer2 = await submitOffer(db, ride2.rideId, 'tp', 471000, 'o-tc-second');
    expect(offer2.status).toBe(409);
    expect(offer2.body.error?.code ?? offer2.body.code).toBe('JOB_LIMIT_REACHED');

    // One active job completes → slot frees → the pending offer selects.
    seedActiveAssignedRide(db, 'tc-act-0', 'tp', 'RIDE_COMPLETED');
    rideDoc = db.getDoc('rides', ride.rideId)!;
    res = await selectOffer(
      db,
      ride.rideId,
      offerId,
      'pt',
      rideDoc.version as number,
    );
    expect(res.status).toBe(200);
    expect(res.body.data.state).toBe('DRIVER_ASSIGNED');
    expect(res.body.data.assignedDriverId).toBe('tp');
  });

  it('concurrent selections cannot exceed the cap', async () => {
    const db = memoryDb();
    seedPartner(db, 'tp2', 'Container Truck', { capacityKg: 30000 });
    seedMovePricing(db);

    // Partner at 3 active jobs; two passengers race to select the partner's
    // offers on two different requests — only one slot remains.
    for (let i = 0; i < PARTNER_MAX_ACTIVE_JOBS - 1; i++) {
      seedActiveAssignedRide(db, `cc-act-${i}`, 'tp2', 'RIDE_STARTED');
    }

    const rides: Array<{ rideId: string; offerId: string; passengerId: string }> = [];
    for (const p of ['pc1', 'pc2']) {
      seedPassenger(db, p);
      const ride = await createRide(
        db,
        p,
        moveBody('move_truck', 4000, `cc-${p}`),
        `idem-cc-${p}`,
      );
      const offer = await submitOffer(db, ride.rideId, 'tp2', 471000, `o-cc-${p}`);
      expect(offer.status).toBe(201);
      rides.push({
        rideId: ride.rideId,
        offerId: offer.body.data.offerId as string,
        passengerId: p,
      });
    }

    const results = await Promise.all(
      rides.map((r) =>
        selectOffer(db, r.rideId, r.offerId, r.passengerId, 2),
      ),
    );
    const statuses = results.map((r) => r.status).sort();
    // Exactly one wins the last slot; the other is rejected.
    expect(statuses).toEqual([200, 409]);
    const winner = results.find((r) => r.status === 200)!;
    expect(winner.body.data.state).toBe('DRIVER_ASSIGNED');
    // Partner now holds exactly 4 active jobs — a third selection fails.
    seedPassenger(db, 'pc3');
    const ride3 = await createRide(
      db,
      'pc3',
      moveBody('move_truck', 4000, 'cc-pc3'),
      'idem-cc-pc3',
    );
    const offer3 = await submitOffer(db, ride3.rideId, 'tp2', 471000, 'o-cc-pc3');
    // Offer submission itself is blocked at the cap.
    expect(offer3.status).toBe(409);
  });

  it('non-trailer partner classes share the same 4-job cap', async () => {
    const db = memoryDb();
    seedPartner(db, 'tp3', 'Truck / Lorry', { capacityKg: 20000 });
    seedMovePricing(db);
    for (let i = 0; i < PARTNER_MAX_ACTIVE_JOBS; i++) {
      seedActiveAssignedRide(db, `nt-act-${i}`, 'tp3', 'DRIVER_EN_ROUTE');
    }
    seedPassenger(db, 'pnt');
    const ride = await createRide(
      db,
      'pnt',
      moveBody('move_truck', 5000, 'nt'),
      'idem-nt',
    );
    const offer = await submitOffer(db, ride.rideId, 'tp3', 471000, 'o-nt');
    expect(offer.status).toBe(409);
    expect(offer.body.error?.code ?? offer.body.code).toBe('JOB_LIMIT_REACHED');
  });

  it('cumulative active weight + new request must stay within capacity', async () => {
    const db = memoryDb();
    // Truck partner: 20,000 kg capacity. Already carrying 17,000 kg.
    seedPartner(db, 'tw', 'Truck / Lorry', { capacityKg: 20000 });
    seedMovePricing(db);
    seedActiveAssignedRide(db, 'tw-a', 'tw', 'DRIVER_EN_ROUTE', 12000);
    seedActiveAssignedRide(db, 'tw-b', 'tw', 'RIDE_STARTED', 5000);

    // 4,000 kg request → 17,000 + 4,000 = 21,000 > 20,000 → rejected at offer.
    seedPassenger(db, 'pw1');
    const rideOver = await createRide(
      db,
      'pw1',
      moveBody('move_truck', 4000, 'tw-over'),
      'idem-tw-over',
    );
    const over = await submitOffer(db, rideOver.rideId, 'tw', 471000, 'o-tw-over');
    expect(over.status).toBe(422);
    expect(over.body.error?.code ?? over.body.code).toBe('CAPACITY_EXCEEDED');
    expect(over.body.error?.message ?? over.body.message).toBe(
      'You have exceeded maximum weight.',
    );

    // 3,000 kg request → 17,000 + 3,000 = 20,000 = capacity → allowed.
    seedPassenger(db, 'pw2');
    const rideFit = await createRide(
      db,
      'pw2',
      moveBody('move_truck', 3000, 'tw-fit'),
      'idem-tw-fit',
    );
    const fit = await submitOffer(db, rideFit.rideId, 'tw', 471000, 'o-tw-fit');
    expect(fit.status).toBe(201);

    // Acceptance re-validates: grow the partner's load after the offer so
    // the same offer now exceeds capacity → selectOffer rejects.
    seedActiveAssignedRide(db, 'tw-c', 'tw', 'DRIVER_ASSIGNED', 3000);
    const rideDoc = db.getDoc('rides', rideFit.rideId)!;
    const sel = await selectOffer(
      db,
      rideFit.rideId,
      fit.body.data.offerId as string,
      'pw2',
      rideDoc.version as number,
    );
    // 17,000 + 3,000 (tw-c) + 3,000 (new) = 23,000 > 20,000 → weight error.
    expect(sel.status).toBe(422);
    expect(sel.body.error?.code ?? sel.body.code).toBe('CAPACITY_EXCEEDED');
    expect(sel.body.error?.message ?? sel.body.message).toBe(
      'You have exceeded maximum weight.',
    );
  });
});

// ---------------------------------------------------------------------------
// 8. Courier regression — courierVehicle matching unchanged
// ---------------------------------------------------------------------------

describe('courier regression', () => {
  it('courier requests still enforce courierVehicle, not the rides matrix', async () => {
    const db = memoryDb();
    // Driver registered as a bike-class ride vehicle.
    seedDriver(db, 'd-courier', 'zip');
    seedPassenger(db, 'p-courier');
    seedPricing(db);
    const ride = await createRide(
      db,
      'p-courier',
      {
        pickup: { lat: 24.86, lng: 67.0, address: 'A' },
        destination: { lat: 24.9, lng: 67.1, address: 'B' },
        city: 'Karachi',
        category: 'courier_bike',
        serviceType: 'courier',
        courierVehicle: 'car',
        passengerOfferMinor: 25000,
        pricingSnapshotId: 'snap-1',
        paymentMethod: 'CASH',
        parcel: {
          senderName: 'Ali Sender',
          senderPhone: '+923001111111',
          receiverName: 'Bilal Receiver',
          receiverPhone: '+923009999999',
          parcelCategory: 'documents',
          size: 'SMALL',
          weightKg: 1.5,
          quantity: 1,
          description: 'Papers',
          handlingInstructions: 'Keep dry',
        },
      },
      'idem-courier',
    );
    const res = await submitOffer(db, ride.rideId, 'd-courier', 25000, 'o-courier');
    // zip → bike class; request needs 'car' → mismatch (existing rule).
    expect(res.status).toBe(422);
    expect(res.body.error?.code ?? res.body.code).toBe('DRIVER_VEHICLE_MISMATCH');
  }
  );
});
