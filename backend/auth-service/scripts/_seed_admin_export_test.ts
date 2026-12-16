import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';

initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
const db = getFirestore();

const PASSENGER = 'Osv3ocmgv8LF1hpuKdS6esNhYM84';
const DRIVER = 'aK85Sjnf'; // resolved below

async function main() {
  const users = await db.collection('users').get();
  const maham = users.docs.find((d) => d.data().displayName === 'Maham');
  const driverUid = maham ? maham.id : DRIVER;
  console.log('driver:', driverUid, maham?.data().displayName);

  const t0 = Date.now() - 3600_000;
  const iso = (ms: number) => new Date(t0 + ms).toISOString();

  await db.collection('rides').doc('qa-ride-001').set({
    passengerId: PASSENGER,
    assignedDriverId: driverUid,
    state: 'RIDE_COMPLETED',
    serviceType: 'ride',
    category: 'mini',
    city: 'Rawalpindi',
    pickup: { address: 'Committee Chowk, Rawalpindi', lat: 33.6, lng: 73.06 },
    destination: { address: 'Bahria Town Phase 7, Rawalpindi', lat: 33.52, lng: 73.1 },
    distanceKm: 12.4,
    estimatedDurationMin: 28,
    agreedFareMinor: 45000,
    agreedFareCurrency: 'Rs',
    paymentMethod: 'cash',
    version: 7,
    createdAt: iso(0),
    assignedAt: iso(180_000),
    arrivedAt: iso(600_000),
    startedAt: iso(720_000),
    completedAt: iso(2400_000),
    closedAt: iso(2500_000),
    updatedAt: iso(2500_000),
  });

  await db.collection('rides').doc('qa-move-001').set({
    passengerId: PASSENGER,
    state: 'RIDE_CANCELLED',
    serviceType: 'move',
    category: 'pickups',
    city: 'Islamabad',
    pickup: { address: 'G-9 Markaz, Islamabad', lat: 33.69, lng: 73.03 },
    destination: { address: 'I-10/3, Islamabad', lat: 33.65, lng: 73.02 },
    distanceKm: 6.1,
    estimatedDurationMin: 18,
    passengerOfferMinor: 90000,
    payoutCurrency: 'Rs',
    paymentMethod: 'cash',
    cancelledBy: 'passenger',
    cancellationReason: 'Changed my mind',
    cancellationFeeMinor: 5000,
    version: 3,
    createdAt: iso(0),
    updatedAt: iso(900_000),
  });

  await db.collection('outbox').add({
    aggregateId: 'qa-move-001',
    eventType: 'ride.cancelled',
    occurredAt: iso(900_000),
    payload: { cancelledBy: 'passenger' },
  });

  await db.collection('offers').add({
    rideId: 'qa-ride-001',
    driverId: driverUid,
    status: 'ACCEPTED',
    amountMinor: 45000,
    expiresAt: iso(240_000),
  });
  console.log('seeded');
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
