import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { memoryDb } from './helpers/memory_db';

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

function seedPricing(db: ReturnType<typeof memoryDb>, id = 'snap-1') {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.seed('pricingSnapshots', id, {
    snapshotId: id,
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

describe('logistics offers redesign backend support', () => {
  it('driver snapshot falls back to cargo application vehicle details when no driver profile exists', async () => {
    const db = memoryDb();
    // Passenger making the move booking.
    db.seed('users', 'pass-1', {
      uid: 'pass-1',
      phoneNumber: '+923001111111',
      displayName: 'Passenger',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    // Logistics partner: NO driver onboarding profile, vehicle facts only in
    // the approved cargo vendor application.
    db.seed('users', 'lp-1', {
      uid: 'lp-1',
      phoneNumber: '+923003333333',
      displayName: 'Hamza Partner',
      role: 'vendor',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      vendorApplications: {
        cargo: {
          status: 'approved',
          details: {
            city: 'Lahore',
            registrationNumber: 'LEA-4521',
            vehicleType: 'Loader Rickshaw',
            loadCapacity: '500kg',
            vehicleColour: 'Red',
            vehicleMake: 'Toyota',
            vehicleModel: 'Hiace',
            vehicleYear: 2019,
          },
          vehiclePhotoData: 'data:image/jpeg;base64,c2VlZA==',
        },
      },
    });
    // Online marker only — vehicle facts must still come from the cargo
    // application fallback under test.
    db.seed('drivers', 'lp-1', { availabilityState: 'online' });
    seedPricing(db);
    const passengerApp = appFor(db, 'pass-1');
    const create = await request(passengerApp)
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'snap-fallback-create')
      .send({
        serviceType: 'move',
        category: 'move_loader',
        pricingSnapshotId: 'snap-1',
        passengerOfferMinor: 471000,
        paymentMethod: 'CASH',
        pickup: { lat: 31.47, lng: 74.27, address: 'Izmir Town, Lahore' },
        destination: { lat: 31.53, lng: 74.35, address: 'Paragon City, Lahore' },
        city: 'Lahore',
        cargo: {
          shipmentType: 'intracity',
          cargoType: 'furniture',
          weightKg: 120,
          packageCount: 2,
          dimensionsCm: { lengthCm: 100, widthCm: 60, heightCm: 80 },
          description: 'Sofa',
          senderName: 'S', senderPhone: '+923001111111',
          receiverName: 'R', receiverPhone: '+923009999999',
          deliveryTime: { preference: 'within_12h' },
          photos: [],
        },
      });
    expect(create.status).toBe(201);
    const rideId = create.body.data.rideId as string;

    // Partner offers (direct offer creation path).
    const partnerApp = appFor(db, 'lp-1');
    const offer = await request(partnerApp)
      .post(`/v1/rides/${rideId}/offers`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'snap-fallback-offer')
      .send({ type: 'DRIVER_COUNTEROFFER', amountMinor: 500000 });
    expect(offer.status).toBe(201);

    const list = await request(passengerApp)
      .get(`/v1/rides/${rideId}/offers`)
      .set('Authorization', 'Bearer t');
    expect(list.status).toBe(200);
    const listData = list.body.data ?? list.body;
    const listOffers = listData.offers ?? listData;
    const snap = (listOffers[0] ?? list.body.offers?.[0]).driverSnapshot;
    expect(snap.displayName).toBe('Hamza Partner');
    expect(snap.vehiclePhotoUrl).toBe('data:image/jpeg;base64,c2VlZA==');
    // Cargo application fallback facts — including the year the partner
    // entered at registration (B6: previously dropped by a /^\\d{4}$/ parse
    // that rejected the normalized number).
    expect(snap.vehicle.plateNumber).toBe('LEA-4521');
    expect(snap.vehicle.make).toBe('Toyota');
    expect(snap.vehicle.model).toBe('Hiace');
    expect(snap.vehicle.year).toBe(2019);
    expect(snap.vehicle.capacity).toBe('500kg');
  });

  it('GET /v1/drivers/:driverId/reviews returns real passenger ratings newest-first with reviewer names', async () => {
    const db = memoryDb();
    db.seed('users', 'pass-1', {
      uid: 'pass-1',
      phoneNumber: '+923001111111',
      displayName: 'Ahmed Raza',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    db.seed('users', 'pass-2', {
      uid: 'pass-2',
      phoneNumber: '+923001112222',
      displayName: 'Fatima Noor',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    db.seed('ratings', 'rate-1', {
      rideId: 'r-a',
      raterId: 'pass-1',
      ratedId: 'lp-1',
      ratingType: 'passenger_rates_driver',
      stars: 5,
      comment: 'Very careful with fragile cargo.',
      createdAt: '2026-05-10T10:00:00.000Z',
    });
    db.seed('ratings', 'rate-2', {
      rideId: 'r-b',
      raterId: 'pass-2',
      ratedId: 'lp-1',
      ratingType: 'passenger_rates_driver',
      stars: 4,
      createdAt: '2026-05-20T10:00:00.000Z',
    });
    // Noise: opposite direction + different driver must be excluded.
    db.seed('ratings', 'rate-3', {
      rideId: 'r-c',
      raterId: 'lp-1',
      ratedId: 'pass-1',
      ratingType: 'driver_rates_passenger',
      stars: 5,
      createdAt: '2026-05-21T10:00:00.000Z',
    });
    db.seed('ratings', 'rate-4', {
      rideId: 'r-d',
      raterId: 'pass-1',
      ratedId: 'other-driver',
      ratingType: 'passenger_rates_driver',
      stars: 1,
      createdAt: '2026-05-22T10:00:00.000Z',
    });

    const res = await request(appFor(db, 'pass-2'))
      .get('/v1/drivers/lp-1/reviews')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(2);
    expect(res.body.data.average).toBeCloseTo(4.5);
    expect(res.body.data.reviews).toHaveLength(2);
    // Newest first.
    expect(res.body.data.reviews[0].createdAt).toBe('2026-05-20T10:00:00.000Z');
    expect(res.body.data.reviews[0].stars).toBe(4);
    expect(res.body.data.reviews[0].reviewerName).toBe('Fatima Noor');
    expect(res.body.data.reviews[0].comment).toBeNull();
    expect(res.body.data.reviews[1].reviewerName).toBe('Ahmed Raza');
    expect(res.body.data.reviews[1].comment).toBe('Very careful with fragile cargo.');
  });

  it('POST /v1/rides/:rideId/passenger-offer updates passengerOfferMinor within bounds (passenger counter-offer)', async () => {
    const db = memoryDb();
    db.seed('users', 'pass-1', {
      uid: 'pass-1',
      phoneNumber: '+923001111111',
      displayName: 'Passenger',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    db.seed('users', 'lp-1', {
      uid: 'lp-1',
      phoneNumber: '+923003333333',
      displayName: 'Partner',
      role: 'vendor',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      vendorApplications: { cargo: { status: 'approved' } },
    });
    seedPricing(db);
    const passengerApp = appFor(db, 'pass-1');
    const create = await request(passengerApp)
      .post('/v1/rides')
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-create')
      .send({
        serviceType: 'move',
        category: 'move_loader',
        pricingSnapshotId: 'snap-1',
        passengerOfferMinor: 471000,
        paymentMethod: 'CASH',
        pickup: { lat: 31.47, lng: 74.27, address: 'A' },
        destination: { lat: 31.53, lng: 74.35, address: 'B' },
        city: 'Lahore',
        cargo: {
          shipmentType: 'intracity',
          cargoType: 'furniture',
          weightKg: 120,
          packageCount: 2,
          dimensionsCm: { lengthCm: 100, widthCm: 60, heightCm: 80 },
          description: 'Sofa',
          senderName: 'S', senderPhone: '+923001111111',
          receiverName: 'R', receiverPhone: '+923009999999',
          deliveryTime: { preference: 'asap' },
          photos: [],
        },
      });
    expect(create.status).toBe(201);
    const rideId = create.body.data.rideId as string;

    // In-bounds counter — pricing fixture bounds 200000..900000.
    const ok = await request(passengerApp)
      .post(`/v1/rides/${rideId}/passenger-offer`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-counter-ok')
      .send({ amountMinor: 300000 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.passengerOfferMinor).toBe(300000);
    expect(ok.body.data.previousOfferMinor).toBe(471000);
    const ride = db.getDoc('rides', rideId)!;
    expect(ride.passengerOfferMinor).toBe(300000);
    // requestVersion untouched — partner offers stay valid.
    expect(ride.requestVersion ?? 1).toBe(1);

    // Idempotent replay returns the same snapshot without double-writing.
    const replayRes = await request(passengerApp)
      .post(`/v1/rides/${rideId}/passenger-offer`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-counter-ok')
      .send({ amountMinor: 300000 });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.passengerOfferMinor).toBe(300000);

    // Out of bounds rejected.
    const high = await request(passengerApp)
      .post(`/v1/rides/${rideId}/passenger-offer`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-counter-high')
      .send({ amountMinor: 950000 });
    expect(high.status).toBe(422);
    const low = await request(passengerApp)
      .post(`/v1/rides/${rideId}/passenger-offer`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-counter-low')
      .send({ amountMinor: 150000 });
    expect(low.status).toBe(422);

    // Non-owner rejected.
    const foreign = await request(appFor(db, 'lp-1'))
      .post(`/v1/rides/${rideId}/passenger-offer`)
      .set('Authorization', 'Bearer t')
      .set('Idempotency-Key', 'pc-counter-foreign')
      .send({ amountMinor: 300000 });
    expect(foreign.status).toBe(403);
  });

  it('GET /v1/drivers/:driverId/reviews returns empty page (not fabricated data) for a partner with no ratings', async () => {
    const db = memoryDb();
    db.seed('users', 'pass-1', {
      uid: 'pass-1',
      phoneNumber: '+923001111111',
      displayName: 'Passenger',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
    });
    const res = await request(appFor(db, 'pass-1'))
      .get('/v1/drivers/nobody/reviews')
      .set('Authorization', 'Bearer t');
    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(0);
    expect(res.body.data.average).toBeNull();
    expect(res.body.data.reviews).toEqual([]);
  });
});
