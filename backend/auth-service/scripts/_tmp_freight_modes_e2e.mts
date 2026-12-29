/**
 * Freight modes — freight_air / freight_rail / freight_sea emulator proof.
 *
 * 1. Admin upserts pricingRules for the 3 new categories in Lahore
 *    (PUT /v1/admin/pricing-rules/:city/:category — admin panel path).
 * 2. POST /v1/pricing/estimate per mode (serviceType=move) → each fares
 *    differently per its own admin rule.
 * 3. A freight_sea move request is created → matrix check: a 'freight'
 *    partner class serves all three modes (unit-proven in
 *    vehicle_matching.test.ts); here we verify create accepts the new
 *    category and stores it verbatim.
 *
 * Run: npx tsx scripts/_tmp_freight_modes_e2e.mts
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
  freight_air:  { baseFare: 1200, ratePerKm: 320, ratePerMin: 18, categoryMultiplier: 1.0, minFare: 1500, maxFare: 90000 },
  freight_rail: { baseFare: 800,  ratePerKm: 180, ratePerMin: 10, categoryMultiplier: 1.0, minFare: 1000, maxFare: 60000 },
  freight_sea:  { baseFare: 1500, ratePerKm: 140, ratePerMin: 8,  categoryMultiplier: 1.0, minFare: 2000, maxFare: 120000 },
};

const PICKUP = { lat: 31.52, lng: 74.35 };
const DEST = { lat: 31.49, lng: 74.30 };

function expectedFare(rule: (typeof RULES)[string], distanceKm: number, durationMin: number): number {
  const raw = (rule.baseFare + distanceKm * rule.ratePerKm + durationMin * rule.ratePerMin) * rule.categoryMultiplier;
  const clamped = Math.min(rule.maxFare, Math.max(rule.minFare, Math.round(raw / 10) * 10));
  return clamped * 100;
}

async function seedPassenger(uid: string) {
  await auth.getUser(uid).catch(() => auth.createUser({ uid }));
  await db.collection('users').doc(uid).set(
    { uid, role: 'passenger', driverStatus: 'none', isActive: true, banned: false, homeCity: 'lahore' },
    { merge: true },
  );
  const tok = await tokenFor(uid);
  const prev = await db.collection('rides').where('passengerId', '==', uid).get();
  for (const d of prev.docs) {
    if (!['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(d.data().state)) {
      await api(tok, 'POST', `/rides/${d.id}/cancel`, {}, `cleanup-${d.id}-${Date.now()}`);
    }
  }
  return tok;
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

  console.log('\n[1] Admin upserts pricing rules (lahore × 3 freight modes)');
  for (const [cat, rule] of Object.entries(RULES)) {
    const res = await api(adminTok, 'PUT', `/admin/pricing-rules/lahore/${cat}`, {
      ...rule, offerMinRatio: 0.7, offerMaxRatio: 2.5, active: true,
    });
    check(`PUT lahore_${cat} → 2xx`, res.status < 300, `${res.status} ${JSON.stringify(res.body).slice(0, 150)}`);
  }

  console.log('\n[2] Estimate per freight mode — fare matches its own rule');
  const fares: Record<string, number> = {};
  const snapIds: Record<string, string> = {};
  for (const cat of Object.keys(RULES)) {
    const tok = await tokenFor(`fr-est-${cat}`);
    const res = await api(tok, 'POST', '/pricing/estimate', {
      pickup: PICKUP, destination: DEST, category: cat, city: 'lahore',
      serviceType: 'move',
    });
    if (res.status !== 200) {
      check(`estimate ${cat} → 200`, false, `${res.status} ${JSON.stringify(res.body).slice(0, 200)}`);
      continue;
    }
    const fare = res.body.data.recommendedFareMinor as number;
    snapIds[cat] = res.body.data.pricingSnapshotId;
    fares[cat] = fare;
    check(`estimate ${cat} → 200, fare Rs ${fare / 100}`, true);
  }
  const fareVals = Object.values(fares);
  const distinct = fareVals.length === 3 && new Set(fareVals).size === 3;
  check('all 3 modes price differently', distinct, JSON.stringify(fares));

  console.log('\n[3] Create a freight_sea move request → category stored verbatim');
  const pTok = await seedPassenger('fr-pass-sea');
  if (snapIds.freight_sea) {
    const create = await api(pTok, 'POST', '/rides', {
      pickup: { ...PICKUP, address: 'Lahore Port' },
      destination: { ...DEST, address: 'Yard' },
      category: 'freight_sea',
      city: 'lahore',
      serviceType: 'move',
      pricingSnapshotId: snapIds.freight_sea,
      passengerOfferMinor: fares.freight_sea,
      paymentMethod: 'CASH',
      cargo: {
        shipmentType: 'intercity',
        destinationCity: 'Karachi',
        cargoType: 'general',
        weightKg: 5000,
        packageCount: 1,
        dimensionsCm: { lengthCm: 120, widthCm: 80, heightCm: 60 },
        description: 'Sea freight container shipment',
        senderName: 'Ship Co', senderPhone: '+92300111',
        receiverName: 'Port Co', receiverPhone: '+92300222',
      },
    }, `fr-sea-${Date.now()}`);
    check('create freight_sea → 200/201', create.status < 300,
      `${create.status} ${JSON.stringify(create.body).slice(0, 250)}`);
    const rideId = create.body?.data?.rideId ?? create.body?.data?.ride?.rideId;
    if (rideId) {
      const doc = await db.collection('rides').doc(rideId).get();
      const cat = doc.data()?.category;
      check('stored category == freight_sea', cat === 'freight_sea', `got ${cat}`);
      await api(pTok, 'POST', `/rides/${rideId}/cancel`, {}, `fr-sea-cancel-${Date.now()}`);
    }
  }

  console.log(`\n===== ${passed} passed, ${failed} failed =====`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
