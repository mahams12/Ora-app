/**
 * 6-Seater / 7-Seater / Van / Bus — pricing + pooled-offer emulator proof.
 *
 * 1. Admin upserts pricingRules for all 4 new categories in Lahore
 *    (PUT /v1/admin/pricing-rules/:city/:category — admin panel path).
 * 2. POST /v1/pricing/estimate per category → fare matches the fare engine
 *    and every class prices DIFFERENTLY.
 * 3. Pool matrix live:
 *      - van request → visible to six_seater AND van drivers (not easy/bus)
 *      - six_seater request → visible to van driver
 *      - bus request → visible ONLY to bus driver
 * 4. Cross-class offers: a six_seater driver counters on a VAN request,
 *    a van driver accepts the passenger price — passenger sees both offers
 *    with each driver's real vehicle class, selects the six-seater offer.
 * 5. Negatives: easy driver on six_seater request → DRIVER_VEHICLE_MISMATCH;
 *    van driver on bus request → DRIVER_VEHICLE_MISMATCH.
 *
 * Run: npx tsx scripts/_tmp_large_vehicle_pool_e2e.mts
 */
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  ADMIN_OPERATORS_COLLECTION,
  ROLE_DEFAULT_PERMISSIONS,
} from '../src/admin/types';

initializeApp({ projectId: 'ora-app-d8112' });
const auth = getAuth();
const db = getFirestore();
const API = 'http://localhost:8080/v1';
const ADMIN_UID = 'MCZwHZEBqFDLFAUgEiFX9aKHCeqt';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) { passed += 1; console.log(`  PASS ${name}`); }
  else { failed += 1; console.log(`  FAIL ${name} ${detail}`); }
}

async function tokenFor(uid: string): Promise<string> {
  try { await auth.getUser(uid); }
  catch { await auth.createUser({ uid }); }
  const custom = await auth.createCustomToken(uid);
  const r = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }) },
  );
  return ((await r.json()) as { idToken: string }).idToken;
}

async function api(token: string | null, method: string, path: string, body?: any, idem?: string) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(idem ? { 'Idempotency-Key': idem } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json: any = null;
  try { json = await r.json(); } catch {}
  return { status: r.status, body: json };
}

const RULES: Record<string, { baseFare: number; ratePerKm: number; ratePerMin: number; categoryMultiplier: number; minFare: number; maxFare: number }> = {
  six_seater:   { baseFare: 200, ratePerKm: 70,  ratePerMin: 4,   categoryMultiplier: 1.0, minFare: 250, maxFare: 10000 },
  seven_seater: { baseFare: 220, ratePerKm: 78,  ratePerMin: 4.5, categoryMultiplier: 1.0, minFare: 280, maxFare: 11000 },
  van:          { baseFare: 250, ratePerKm: 88,  ratePerMin: 5,   categoryMultiplier: 1.0, minFare: 300, maxFare: 13000 },
  bus:          { baseFare: 400, ratePerKm: 130, ratePerMin: 7,   categoryMultiplier: 1.0, minFare: 500, maxFare: 25000 },
};

const PICKUP = { lat: 31.52, lng: 74.35 };
const DEST = { lat: 31.49, lng: 74.30 };

function expectedFare(rule: (typeof RULES)[string], distanceKm: number, durationMin: number): number {
  const raw = (rule.baseFare + distanceKm * rule.ratePerKm + durationMin * rule.ratePerMin) * rule.categoryMultiplier;
  const clamped = Math.min(rule.maxFare, Math.max(rule.minFare, Math.round(raw / 10) * 10));
  return clamped * 100;
}

async function seedDriver(uid: string, vehicleCategory: string, name: string) {
  await auth.getUser(uid).catch(() => auth.createUser({ uid }));
  await db.collection('users').doc(uid).set(
    { uid, displayName: name, role: 'driver', driverStatus: 'approved', activeMode: 'driver', isActive: true, banned: false },
    { merge: true },
  );
  await db.collection('drivers').doc(uid).set(
    {
      uid,
      fullName: name,
      vehicle: { category: vehicleCategory, make: 'Toyota', model: `${name} Vehicle`, year: 2022, color: 'White', plateNumber: 'LEA-9000' },
      homeCity: 'lahore',
      availabilityState: 'offline',
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
  // Going online requires a wallet balance ≥ the admin min-online threshold.
  await db.collection('walletAccounts').doc(uid).set(
    { uid, balanceMinor: 100000, updatedAt: new Date().toISOString() },
    { merge: true },
  );
  const tok = await tokenFor(uid);
  const on = await api(tok, 'POST', '/drivers/go-online', {});
  check(`${name} go-online → online`, on.status === 200, `${on.status} ${JSON.stringify(on.body).slice(0, 150)}`);
  return tok;
}

async function seedPassenger(uid: string) {
  await auth.getUser(uid).catch(() => auth.createUser({ uid }));
  await db.collection('users').doc(uid).set(
    { uid, role: 'passenger', driverStatus: 'none', isActive: true, banned: false, homeCity: 'lahore' },
    { merge: true },
  );
  const tok = await tokenFor(uid);
  // Cancel any lingering open rides so one-active-ride doesn't collide.
  const prev = await db.collection('rides').where('passengerId', '==', uid).get();
  for (const d of prev.docs) {
    if (!['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(d.data().state)) {
      await api(tok, 'POST', `/rides/${d.id}/cancel`, {},
        `cleanup-${d.id}-${Date.now()}`);
    }
  }
  return tok;
}

async function createRide(pTok: string, category: string, idemTag: string) {
  const est = await api(pTok, 'POST', '/pricing/estimate', {
    pickup: PICKUP, destination: DEST, category, city: 'lahore', serviceType: 'ride',
  });
  if (est.status !== 200) return { ok: false as const, est };
  const create = await api(pTok, 'POST', '/rides', {
    pickup: PICKUP,
    destination: DEST,
    category,
    city: 'lahore',
    serviceType: 'ride',
    pricingSnapshotId: est.body.data.pricingSnapshotId,
    passengerOfferMinor: est.body.data.recommendedFareMinor,
    passengerCount: 4,
    paymentMethod: 'CASH',
  }, `${idemTag}-${Date.now()}`);
  return { ok: true as const, est, create };
}

async function openRideIds(dTok: string): Promise<Set<string>> {
  const res = await api(dTok, 'GET', '/rides/open?serviceType=ride&limit=50');
  if (res.status !== 200) return new Set();
  return new Set((res.body.data.rides as any[]).map((r) => r.rideId));
}

async function main() {
  const opRef = db.collection(ADMIN_OPERATORS_COLLECTION).doc(ADMIN_UID);
  if (!(await opRef.get()).exists) {
    await opRef.set({
      uid: ADMIN_UID, email: 'devin-admin@ora.local', displayName: 'Devin Admin',
      role: 'super_admin', permissions: [...ROLE_DEFAULT_PERMISSIONS.super_admin],
      status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
  }
  const adminTok = await tokenFor(ADMIN_UID);

  // ── 1. Pricing rules ────────────────────────────────────────────────────
  console.log('\n[1] Admin upserts pricing rules (lahore × 4 new categories)');
  for (const [cat, rule] of Object.entries(RULES)) {
    const res = await api(adminTok, 'PUT', `/admin/pricing-rules/lahore/${cat}`, {
      ...rule, offerMinRatio: 0.7, offerMaxRatio: 2.5, active: true,
    });
    check(`PUT lahore_${cat} → 2xx`, res.status < 300, `${res.status} ${JSON.stringify(res.body).slice(0, 150)}`);
  }

  // ── 2. Per-category estimates ───────────────────────────────────────────
  console.log('\n[2] Estimate per category — fare matches its own admin rule');
  const fares: Record<string, number> = {};
  for (const cat of Object.keys(RULES)) {
    const tok = await tokenFor(`lg-est-${cat}`); // spread the 10/min estimate limit
    const res = await api(tok, 'POST', '/pricing/estimate', {
      pickup: PICKUP, destination: DEST, category: cat, city: 'lahore', serviceType: 'ride',
    });
    if (res.status !== 200) {
      check(`estimate ${cat} → 200`, false, `${res.status} ${JSON.stringify(res.body).slice(0, 200)}`);
      continue;
    }
    const d = res.body.data;
    const expected = expectedFare(RULES[cat], d.distanceKm, d.durationMin);
    fares[cat] = d.recommendedFareMinor;
    check(`${cat}: fare ${d.recommendedFareMinor} == formula ${expected}`, d.recommendedFareMinor === expected);
    check(
      `${cat}: offer bounds inside [70%,250%]`,
      d.offerBoundMinMinor === Math.round(d.recommendedFareMinor * 0.7) &&
        d.offerBoundMaxMinor === Math.round(d.recommendedFareMinor * 2.5),
    );
  }
  check('all 4 classes price DIFFERENTLY', new Set(Object.values(fares)).size === Object.keys(fares).length,
    JSON.stringify(fares));
  console.log(`  fares: ${JSON.stringify(fares)}`);

  // ── 3. Drivers + passengers ─────────────────────────────────────────────
  console.log('\n[3] Seed pool drivers + passengers');
  const tok6s = await seedDriver('lg-drv-6s', 'six_seater', 'SixSeater Driver');
  const tokVan = await seedDriver('lg-drv-van', 'van', 'Van Driver');
  const tokBus = await seedDriver('lg-drv-bus', 'bus', 'Bus Driver');
  const tokEasy = await seedDriver('lg-drv-easy', 'easy', 'Easy Driver');
  const pVan = await seedPassenger('lg-pass-van');
  const p6s = await seedPassenger('lg-pass-6s');
  const pBus = await seedPassenger('lg-pass-bus');

  // ── 4. Create requests ──────────────────────────────────────────────────
  console.log('\n[4] Passengers create van / six_seater / bus requests');
  const vanRide = await createRide(pVan, 'van', 'lg-van');
  check('van request created', vanRide.ok && vanRide.create.status < 300,
    `${vanRide.ok ? vanRide.create.status : 'est-fail'} ${JSON.stringify(vanRide.ok ? vanRide.create.body : vanRide.est?.body).slice(0, 200)}`);
  const sixRide = await createRide(p6s, 'six_seater', 'lg-6s');
  check('six_seater request created', sixRide.ok && sixRide.create.status < 300,
    `${sixRide.ok ? sixRide.create.status : 'est-fail'} ${JSON.stringify(sixRide.ok ? sixRide.create.body : sixRide.est?.body).slice(0, 200)}`);
  const busRide = await createRide(pBus, 'bus', 'lg-bus');
  check('bus request created', busRide.ok && busRide.create.status < 300,
    `${busRide.ok ? busRide.create.status : 'est-fail'} ${JSON.stringify(busRide.ok ? busRide.create.body : busRide.est?.body).slice(0, 200)}`);
  if (!vanRide.ok || !sixRide.ok || !busRide.ok ||
      vanRide.create.status >= 300 || sixRide.create.status >= 300 || busRide.create.status >= 300) {
    console.log(`\n══════ ${passed} passed, ${failed} failed ══════`); process.exit(1);
  }
  const vanRideId = vanRide.create.body.data.rideId;
  const sixRideId = sixRide.create.body.data.rideId;
  const busRideId = busRide.create.body.data.rideId;

  // Snapshot fares bound per-category
  check('van ride stored van fare', vanRide.create.body.data.recommendedFareMinor === fares.van);
  check('six_seater ride stored six_seater fare', sixRide.create.body.data.recommendedFareMinor === fares.six_seater);
  check('bus ride stored bus fare', busRide.create.body.data.recommendedFareMinor === fares.bus);

  // ── 5. Pooled discovery ─────────────────────────────────────────────────
  console.log('\n[5] Open-requests discovery — pool matrix live');
  const open6s = await openRideIds(tok6s);
  check('6s driver sees VAN request', open6s.has(vanRideId));
  check('6s driver sees SIX_SEATER request', open6s.has(sixRideId));
  check('6s driver does NOT see bus request', !open6s.has(busRideId));

  const openVan = await openRideIds(tokVan);
  check('van driver sees VAN request', openVan.has(vanRideId));
  check('van driver sees SIX_SEATER request', openVan.has(sixRideId));
  check('van driver does NOT see bus request', !openVan.has(busRideId));

  const openBus = await openRideIds(tokBus);
  check('bus driver sees ONLY bus request', openBus.has(busRideId) && !openBus.has(vanRideId) && !openBus.has(sixRideId));

  const openEasy = await openRideIds(tokEasy);
  check('easy driver sees NONE of the pool/bus requests',
    !openEasy.has(vanRideId) && !openEasy.has(sixRideId) && !openEasy.has(busRideId));

  // ── 6. Cross-class offers on the VAN request ────────────────────────────
  console.log('\n[6] Pool offers — 6s counters + van accepts on a VAN request');
  const offer6s = await api(tok6s, 'POST', `/rides/${vanRideId}/offers`, {
    type: 'DRIVER_COUNTEROFFER',
    amountMinor: fares.van + 5000,
    expectedRequestVersion: 1,
    message: 'Six-seater available right now',
  }, `lg-off-6s-${Date.now()}`);
  check('6s driver counter-offer on VAN request → 201', offer6s.status === 201,
    `${offer6s.status} ${JSON.stringify(offer6s.body).slice(0, 200)}`);

  const offerVan = await api(tokVan, 'POST', `/rides/${vanRideId}/offers`, {
    type: 'PASSENGER_PRICE_ACCEPTED',
    amountMinor: fares.van,
    expectedRequestVersion: 1,
  }, `lg-off-van-${Date.now()}`);
  check('van driver accept-price offer → 201', offerVan.status === 201,
    `${offerVan.status} ${JSON.stringify(offerVan.body).slice(0, 200)}`);

  // ── 7. Passenger sees BOTH pool offers with real classes ────────────────
  console.log('\n[7] Passenger offers list — both pool classes visible');
  const offersRes = await api(pVan, 'GET', `/rides/${vanRideId}/offers`);
  const offers = offersRes.body?.data?.offers as any[] | undefined;
  check('passenger sees 2 pool offers', offersRes.status === 200 && (offers?.length ?? 0) === 2,
    `${offersRes.status} count=${offers?.length}`);
  const classes = new Set((offers ?? []).map((o) => o.driverSnapshot?.vehicle?.category));
  check('offer classes = {six_seater, van}', classes.has('six_seater') && classes.has('van'),
    JSON.stringify([...classes]));

  // ── 8. Passenger accepts the 6-seater offer on the VAN request ──────────
  console.log('\n[8] Passenger accepts the six-seater offer');
  const sixOffer = (offers ?? []).find((o) => o.driverSnapshot?.vehicle?.category === 'six_seater');
  const sel = await api(pVan, 'POST', `/rides/${vanRideId}/offers/${sixOffer.offerId}/select`, {},
    `lg-sel-${Date.now()}`);
  check('select 6s offer on VAN request → 2xx', sel.status < 300,
    `${sel.status} ${JSON.stringify(sel.body).slice(0, 250)}`);
  const after = await api(pVan, 'GET', `/rides/${vanRideId}`);
  check('van ride assigned to the 6s driver', after.body?.data?.assignedDriverId === 'lg-drv-6s',
    `assigned=${after.body?.data?.assignedDriverId} state=${after.body?.data?.state}`);

  // ── 9. Negative controls ────────────────────────────────────────────────
  console.log('\n[9] Mismatched classes still fail closed');
  const easyOnSix = await api(tokEasy, 'POST', `/rides/${sixRideId}/offers`, {
    type: 'PASSENGER_PRICE_ACCEPTED', amountMinor: fares.six_seater, expectedRequestVersion: 1,
  }, `lg-neg-easy-${Date.now()}`);
  check('easy driver on six_seater request → DRIVER_VEHICLE_MISMATCH',
    easyOnSix.status === 422 && easyOnSix.body?.error?.code === 'DRIVER_VEHICLE_MISMATCH',
    `${easyOnSix.status} ${JSON.stringify(easyOnSix.body).slice(0, 150)}`);

  const vanOnBus = await api(tokVan, 'POST', `/rides/${busRideId}/offers`, {
    type: 'PASSENGER_PRICE_ACCEPTED', amountMinor: fares.bus, expectedRequestVersion: 1,
  }, `lg-neg-van-${Date.now()}`);
  check('van driver on bus request → DRIVER_VEHICLE_MISMATCH',
    vanOnBus.status === 422 && vanOnBus.body?.error?.code === 'DRIVER_VEHICLE_MISMATCH',
    `${vanOnBus.status} ${JSON.stringify(vanOnBus.body).slice(0, 150)}`);

  // ── Cleanup ─────────────────────────────────────────────────────────────
  await api(p6s, 'POST', `/rides/${sixRideId}/cancel`, {}, `end-6s-${Date.now()}`);
  await api(pBus, 'POST', `/rides/${busRideId}/cancel`, {}, `end-bus-${Date.now()}`);

  console.log(`\n══════ ${passed} passed, ${failed} failed ══════`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('crashed:', e);
  process.exit(1);
});
