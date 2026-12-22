/**
 * One-off verification seed for the Logistics Offers redesign.
 * Creates customer + logistics partner accounts in the emulators, seeds
 * partner vehicle details (real registration-form keys), vehicle/profile
 * photos, genuine ratings, wallet balance — then creates a live move ride
 * with a partner counter-offer through the REAL API so the redesign can be
 * verified end-to-end on device.
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST ??= '127.0.0.1:9000';

const PROJECT = 'oraapp-a9be5';
const API = 'http://127.0.0.1:8080';
const CUSTOMER_UID = 'ZoEr9IsoreW0LXBs79OSNIIcE0ZE';
const PARTNER_UID = '4Fq470tbADcjO9S8Vz2x1uMgGOdG';

// Tiny valid JPEGs (magenta = profile, teal = vehicle) — same test images
// used in previous device verification rounds.
import { readFileSync } from 'node:fs';
const PROFILE_IMG =
  'data:image/png;base64,' + readFileSync('/tmp/profile_b64.txt', 'utf8');
const _unused =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAqf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/ASP/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/ASP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Ap//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IX//2gAMAwEAAgADAAAAEP/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8QH//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8QH//EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAT8QH//Z';

async function idToken(uid: string): Promise<string> {
  const custom = await getAuth().createCustomToken(uid);
  const res = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-key',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const json = (await res.json()) as { idToken?: string };
  if (!json.idToken) throw new Error('token mint failed');
  return json.idToken;
}

async function api(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  idem?: string,
) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(idem ? { 'Idempotency-Key': idem } : {}),
    },
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, json };
}

async function main() {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  const auth = getAuth();
  const db = getFirestore();

  // 1. Auth users (fixed uids).
  for (const [uid, phone] of [
    [CUSTOMER_UID, '+923001111111'],
    [PARTNER_UID, '+923003333333'],
  ] as const) {
    try {
      await auth.createUser({ uid, phoneNumber: phone });
    } catch {
      /* already exists */
    }
  }

  // 2. User docs.
  await db.collection('users').doc(CUSTOMER_UID).set(
    {
      uid: CUSTOMER_UID,
      phoneNumber: '+923001111111',
      displayName: 'Ahmed Raza',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      createdAt: new Date().toISOString(),
    },
    { merge: true },
  );
  await db.collection('users').doc(PARTNER_UID).set(
    {
      uid: PARTNER_UID,
      phoneNumber: '+923003333333',
      displayName: 'Hamza Sheikh',
      role: 'vendor',
      operatingRole: 'logistics_partner',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      avatarData: PROFILE_IMG,
      walletBalanceMinor: 500000,
      vendorApplications: {
        cargo: {
          status: 'approved',
          vehiclePhotoData: 'data:image/png;base64,' + readFileSync('/tmp/vehicle_b64.txt', 'utf8'),
          details: {
            businessName: 'Sheikh Cargo Services',
            contactNumber: '+923003333333',
            businessAddress: 'Izmir Town, Lahore',
            businessType: 'Individual',
            vehicleType: 'Loader Rickshaw',
            loadCapacity: 'Under 1 ton',
            registrationNumber: 'LEA-4521',
            vehicleColour: 'Red',
            vehicleMake: 'United',
            vehicleModel: 'US-100cc',
            vehicleYear: '2021',
          },
        },
      },
      createdAt: new Date().toISOString(),
    },
    { merge: true },
  );

  // 3. Genuine ratings for the partner — reviews section verification.
  const ratings = [
    {
      id: 'redesign-rate-1',
      stars: 5,
      comment: 'Very careful with fragile cargo. On time and professional.',
      createdAt: '2026-05-02T10:00:00.000Z',
      raterName: 'Ahmed Raza',
    },
    {
      id: 'redesign-rate-2',
      stars: 4,
      comment: 'Good service, slight delay in pickup but cargo was safe.',
      createdAt: '2026-05-09T10:00:00.000Z',
      raterName: 'Bilal Ahmed',
    },
    {
      id: 'redesign-rate-3',
      stars: 5,
      comment: null,
      createdAt: '2026-05-15T10:00:00.000Z',
      raterName: 'Fatima Noor',
    },
  ];
  for (const r of ratings) {
    await db.collection('ratings').doc(r.id).set({
      rideId: `hist-${r.id}`,
      raterId: r.raterName === 'Ahmed Raza' ? CUSTOMER_UID : `hist-${r.id}-rater`,
      ratedId: PARTNER_UID,
      ratingType: 'passenger_rates_driver',
      stars: r.stars,
      ...(r.comment ? { comment: r.comment } : {}),
      createdAt: r.createdAt,
    });
    // Reviewer user docs so names resolve.
    if (r.raterName !== 'Ahmed Raza') {
      await db.collection('users').doc(`hist-${r.id}-rater`).set(
        {
          uid: `hist-${r.id}-rater`,
          phoneNumber: '+923009999999',
          displayName: r.raterName,
          role: 'passenger',
          driverStatus: 'none',
          isActive: true,
          banned: false,
        },
        { merge: true },
      );
    }
  }

  // 4. Create a live move ride through the real API.
  const customerToken = await idToken(CUSTOMER_UID);
  const partnerToken = await idToken(PARTNER_UID);

  const estimate = await api(customerToken, 'POST', '/v1/pricing/estimate', {
    pickup: { lat: 31.467, lng: 74.272 },
    destination: { lat: 31.534, lng: 74.352 },
    city: 'Lahore',
    category: 'move_loader',
    serviceType: 'move',
  }, `redesign-est-${Date.now()}`);
  const estData = (estimate.json['data'] ?? estimate.json) as Record<string, unknown>;
  const snapshotId = estData['pricingSnapshotId'] as string | undefined;
  const recommended = estData['recommendedFareMinor'] as number | undefined;
  console.log('estimate', estimate.status, snapshotId, recommended);
  if (estimate.status !== 200 || !snapshotId) {
    console.log(JSON.stringify(estimate.json).slice(0, 400));
    return;
  }

  const create = await api(customerToken, 'POST', '/v1/rides', {
    serviceType: 'move',
    category: 'move_loader',
    pricingSnapshotId: snapshotId,
    passengerOfferMinor: 200000,
    paymentMethod: 'CASH',
    pickup: { lat: 31.467, lng: 74.272, address: 'Izmir Town, Lahore' },
    destination: { lat: 31.534, lng: 74.352, address: 'Paragon City, Lahore' },
    city: 'Lahore',
    cargo: {
      shipmentType: 'intracity',
      cargoType: 'furniture',
      weightKg: 120,
      packageCount: 2,
      dimensionsCm: { lengthCm: 100, widthCm: 60, heightCm: 80 },
      description: 'Sofa and table',
      senderName: 'Ahmed Raza',
      senderPhone: '+923001111111',
      receiverName: 'Bilal Receiver',
      receiverPhone: '+923009999999',
      deliveryTime: { preference: 'within_12h' },
      photos: [],
    },
  }, `redesign-create-${Date.now()}`);
  const createData = (create.json['data'] ?? create.json) as Record<string, unknown>;
  const rideId = createData['rideId'] as string | undefined;
  console.log('create', create.status, rideId);
  if (create.status !== 201 || !rideId) {
    console.log(JSON.stringify(create.json).slice(0, 400));
    return;
  }

  // 5. Partner counter-offer through the real API.
  const offer = await api(partnerToken, 'POST', `/v1/rides/${rideId}/offers`, {
    type: 'DRIVER_COUNTEROFFER',
    amountMinor: 250000,
  }, `redesign-offer-${Date.now()}`);
  console.log('offer', offer.status);
  if (offer.status !== 201) {
    console.log(JSON.stringify(offer.json).slice(0, 400));
    return;
  }
  console.log('RIDE_ID=' + rideId);
  console.log('CUSTOMER_UID=' + CUSTOMER_UID);
  console.log('PARTNER_UID=' + PARTNER_UID);
  console.log('DONE');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
