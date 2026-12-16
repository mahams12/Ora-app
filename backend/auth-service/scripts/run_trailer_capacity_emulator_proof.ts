/**
 * Trailers & Containers — REAL Firestore emulator concurrency proof for
 * the 4-active-job cap enforced inside selectOffer's transaction.
 *
 * memoryDb cannot simulate Firestore optimistic-concurrency retries;
 * this script drives the production RideService.selectOffer against the
 * local emulator:
 *
 *   1. Baseline: partner at 3 active jobs → one select succeeds (4th slot)
 *   2. 5-way concurrent selectOffer on 5 fresh rides/offers, partner at 0
 *      active jobs → EXACTLY 4 succeed (201 DRIVER_ASSIGNED), the 5th is
 *      rejected JOB_LIMIT_REACHED — proving the per-partner lock doc +
 *      in-transaction recount serializes real concurrent acceptances.
 *   3. After one job reaches a terminal state, capacity frees → a new
 *      select succeeds.
 *
 * Run (emulators must be up):
 *   firebase emulators:start --only firestore --project ora-local-bench &
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8181 \
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *   FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000 \
 *   npx tsx scripts/run_trailer_capacity_emulator_proof.ts
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { assertScriptFirebaseTarget } from './lib/script_env';
import { RideService } from '../src/rides/ride_service';
import { RideDomainError } from '../src/rides/types';
import {
  CAPACITY_ACTIVE_STATES,
  TRAILER_PARTNER_MAX_ACTIVE,
} from '../src/rides/vehicle_matching';

const PREFIX = 'tcp_';
const PARTNER = `${PREFIX}partner`;
let passed = 0;
let failed = 0;

function ok(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    failed++;
    console.log(`  FAIL ${name} ${detail}`);
  }
}

const passengerCaller = (uid: string) => ({
  uid,
  phoneNumber: '+923001234567',
  email: null,
  disabled: false,
});

const future = () => new Date(Date.now() + 3_600_000).toISOString();

async function seedPartner(db: FirebaseFirestore.Firestore) {
  await db.collection('users').doc(PARTNER).set({
    uid: PARTNER,
    role: 'vendor',
    displayName: 'Trailer Partner',
    isActive: true,
    banned: false,
    vendorApplications: {
      cargo: {
        status: 'approved',
        details: {
          vehicleType: 'Container Truck',
          capacityKg: 25000,
        },
      },
    },
  });
}

async function seedRideOffer(
  db: FirebaseFirestore.Firestore,
  idx: number,
): Promise<{ rideId: string; offerId: string; passengerId: string }> {
  const passengerId = `${PREFIX}p${idx}`;
  const rideId = `${PREFIX}r${idx}`;
  const offerId = `${PREFIX}o${idx}`;
  await db.collection('users').doc(passengerId).set({
    uid: passengerId,
    role: 'passenger',
    isActive: true,
    banned: false,
  });
  await db.collection('rides').doc(rideId).set({
    rideId,
    passengerId,
    assignedDriverId: null,
    state: 'OFFERS_AVAILABLE',
    version: 2,
    requestVersion: 1,
    category: 'trailers',
    serviceType: 'move',
    city: 'Lahore',
    pickup: { lat: 31.47, lng: 74.27, address: 'A' },
    destination: { lat: 31.53, lng: 74.35, address: 'B' },
    distanceKm: 10,
    estimatedDurationMin: 30,
    passengerOfferMinor: 471000,
    paymentMethod: 'CASH',
    cargo: { weightKg: 1000 },
    expiresAt: future(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await db.collection('rideOffers').doc(offerId).set({
    offerId,
    rideId,
    driverId: PARTNER,
    amountMinor: 471000,
    currency: 'PKR',
    type: 'DRIVER_COUNTEROFFER',
    status: 'PENDING',
    requestVersion: 1,
    expiresAt: future(),
    createdAt: new Date().toISOString(),
  });
  return { rideId, offerId, passengerId };
}

async function seedActiveJob(
  db: FirebaseFirestore.Firestore,
  idx: number,
  state = 'DRIVER_EN_ROUTE',
) {
  const rideId = `${PREFIX}active${idx}`;
  await db.collection('rides').doc(rideId).set({
    rideId,
    passengerId: `${PREFIX}ap${idx}`,
    assignedDriverId: PARTNER,
    state,
    version: 3,
    requestVersion: 1,
    category: 'trailers',
    serviceType: 'move',
    city: 'Lahore',
    expiresAt: future(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return rideId;
}

async function activeJobCount(
  db: FirebaseFirestore.Firestore,
): Promise<number> {
  const snap = await db
    .collection('rides')
    .where('assignedDriverId', '==', PARTNER)
    .where('state', 'in', [...CAPACITY_ACTIVE_STATES])
    .get();
  return snap.size;
}

async function select(
  svc: RideService,
  rideId: string,
  offerId: string,
  passengerId: string,
  tag: string,
) {
  try {
    const res = await svc.selectOffer({
      caller: passengerCaller(passengerId),
      rideId,
      offerId,
      body: { expectedVersion: 2 },
      idempotencyKeyHeader: `${PREFIX}idem-${tag}`,
      correlationId: `tcp-${tag}`,
    });
    return { ok: true as const, status: res.httpStatus };
  } catch (e) {
    return {
      ok: false as const,
      code: e instanceof RideDomainError ? e.code : 'UNKNOWN',
      httpStatus: e instanceof RideDomainError ? e.httpStatus : 0,
    };
  }
}

async function cleanup(db: FirebaseFirestore.Firestore) {
  const cols = [
    'users',
    'rides',
    'rideOffers',
    'idempotencyRecords',
    'outboxEvents',
    'partnerJobLocks',
  ];
  for (const col of cols) {
    const snap = await db.collection(col).get();
    const batch = db.batch();
    for (const d of snap.docs) {
      if (d.id.startsWith(PREFIX)) batch.delete(d.ref);
    }
    await batch.commit();
  }
  await db.collection('partnerJobLocks').doc(PARTNER).delete();
}

async function main() {
  assertScriptFirebaseTarget(process.env);
  initializeApp({ projectId: 'ora-local-bench' });
  const db = getFirestore();
  const svc = new RideService(db);

  await cleanup(db);
  await seedPartner(db);

  // ── 1. Baseline: 3 active → 4th select succeeds, 5th impossible ──────
  console.log('\n[1] baseline: 3 active jobs, selects fill to cap');
  for (let i = 0; i < TRAILER_PARTNER_MAX_ACTIVE - 1; i++) {
    await seedActiveJob(db, i);
  }
  ok('3 active seeded', (await activeJobCount(db)) === 3);

  const b1 = await seedRideOffer(db, 100);
  const b2 = await seedRideOffer(db, 101);
  const r1 = await select(svc, b1.rideId, b1.offerId, b1.passengerId, 'b1');
  ok('4th slot select succeeds', r1.ok && r1.status === 200, JSON.stringify(r1));
  ok('now at cap (4)', (await activeJobCount(db)) === TRAILER_PARTNER_MAX_ACTIVE);

  const r2 = await select(svc, b2.rideId, b2.offerId, b2.passengerId, 'b2');
  ok(
    '5th select rejected JOB_LIMIT_REACHED',
    !r2.ok && r2.code === 'JOB_LIMIT_REACHED',
    JSON.stringify(r2),
  );
  ok('still at cap (4)', (await activeJobCount(db)) === TRAILER_PARTNER_MAX_ACTIVE);

  // ── 2. 5-way concurrent selectOffer — exactly 4 may win ──────────────
  console.log('\n[2] 5 concurrent selectOffer vs fresh partner (0 active)');
  // Free the partner: mark every active job terminal.
  const activeSnap = await db
    .collection('rides')
    .where('assignedDriverId', '==', PARTNER)
    .where('state', 'in', [...CAPACITY_ACTIVE_STATES])
    .get();
  const batch = db.batch();
  for (const d of activeSnap.docs) {
    batch.update(d.ref, { state: 'RIDE_COMPLETED' });
  }
  await batch.commit();
  ok('partner freed to 0', (await activeJobCount(db)) === 0);

  const jobs = await Promise.all(
    Array.from({ length: 5 }, (_, i) => seedRideOffer(db, 200 + i)),
  );
  const results = await Promise.all(
    jobs.map((j, i) => select(svc, j.rideId, j.offerId, j.passengerId, `c${i}`)),
  );
  const wins = results.filter((r) => r.ok && r.status === 200);
  const limitRejects = results.filter(
    (r) => !r.ok && r.code === 'JOB_LIMIT_REACHED',
  );
  const other = results.length - wins.length - limitRejects.length;
  ok('exactly 4 winners', wins.length === TRAILER_PARTNER_MAX_ACTIVE, `wins=${wins.length}`);
  ok('exactly 1 JOB_LIMIT_REACHED', limitRejects.length === 1, `rejects=${limitRejects.length}`);
  ok('no unexpected outcomes', other === 0, `other=${other}`);
  ok('partner holds exactly 4 active', (await activeJobCount(db)) === TRAILER_PARTNER_MAX_ACTIVE);

  // ── 3. Terminal state releases capacity ──────────────────────────────
  console.log('\n[3] terminal completion frees a slot');
  const winnerRideId = (
    await db
      .collection('rides')
      .where('assignedDriverId', '==', PARTNER)
      .where('state', '==', 'DRIVER_ASSIGNED')
      .limit(1)
      .get()
  ).docs[0]?.id;
  ok('found a winning ride', Boolean(winnerRideId));
  if (winnerRideId) {
    await db.collection('rides').doc(winnerRideId).update({ state: 'RIDE_COMPLETED' });
  }
  ok('back to 3 active', (await activeJobCount(db)) === TRAILER_PARTNER_MAX_ACTIVE - 1);
  const j = await seedRideOffer(db, 300);
  const r3 = await select(svc, j.rideId, j.offerId, j.passengerId, 'after-free');
  ok('select succeeds after release', r3.ok && r3.status === 200, JSON.stringify(r3));
  ok('back at cap (4)', (await activeJobCount(db)) === TRAILER_PARTNER_MAX_ACTIVE);

  await cleanup(db);
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
