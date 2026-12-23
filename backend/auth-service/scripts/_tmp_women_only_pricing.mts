/**
 * Women-Only pricing verification — emulator proof.
 *
 * 1. Admin upserts pricingRules for all 5 women-only car classes in Lahore
 *    (PUT /v1/admin/pricing-rules/:city/:category — same path the Pricing &
 *    Fees page uses).
 * 2. POST /v1/pricing/estimate per category → checks the fare matches
 *    fare-engine: R = (B + D·rKm + T·rMin) × catMult, round-10, clamp min/max.
 * 3. Admin bumps one rate → re-estimate → fare must move (adjustment live).
 *
 * Run: npx tsx scripts/_tmp_women_only_pricing.mts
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

// Distinct rates per class so each fare is provably different.
const RULES: Record<string, { baseFare: number; ratePerKm: number; ratePerMin: number; categoryMultiplier: number; minFare: number; maxFare: number }> = {
  zip:       { baseFare: 80,  ratePerKm: 35, ratePerMin: 2,  categoryMultiplier: 1.0,  minFare: 100, maxFare: 4000 },
  easy:      { baseFare: 120, ratePerKm: 50, ratePerMin: 3,  categoryMultiplier: 1.0,  minFare: 150, maxFare: 6000 },
  breeze:    { baseFare: 150, ratePerKm: 62, ratePerMin: 4,  categoryMultiplier: 1.0,  minFare: 200, maxFare: 8000 },
  premium:   { baseFare: 220, ratePerKm: 85, ratePerMin: 5,  categoryMultiplier: 1.25, minFare: 300, maxFare: 12000 },
  executive: { baseFare: 300, ratePerKm: 110, ratePerMin: 6, categoryMultiplier: 1.5,  minFare: 400, maxFare: 16000 },
};

const PICKUP = { lat: 31.52, lng: 74.35 };
const DEST = { lat: 31.49, lng: 74.30 };

function expectedFare(
  rule: (typeof RULES)[string],
  distanceKm: number,
  durationMin: number,
): number {
  const raw =
    (rule.baseFare + distanceKm * rule.ratePerKm + durationMin * rule.ratePerMin) *
    rule.categoryMultiplier;
  const rounded = Math.round(raw / 10) * 10;
  const clamped = Math.min(rule.maxFare, Math.max(rule.minFare, rounded));
  return clamped * 100; // minor units
}

async function main() {
  // Operator doc (emulator wipes between boots).
  const opRef = db.collection(ADMIN_OPERATORS_COLLECTION).doc(ADMIN_UID);
  if (!(await opRef.get()).exists) {
    await opRef.set({
      uid: ADMIN_UID,
      email: 'devin-admin@ora.local',
      displayName: 'Devin Admin',
      role: 'super_admin',
      permissions: [...ROLE_DEFAULT_PERMISSIONS.super_admin],
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  await auth.getUser('wo-pass').catch(() => auth.createUser({ uid: 'wo-pass' }));
  await db.collection('users').doc('wo-pass').set(
    { uid: 'wo-pass', role: 'passenger', driverStatus: 'none', isActive: true, banned: false, homeCity: 'lahore' },
    { merge: true },
  );
  const adminTok = await tokenFor(ADMIN_UID);
  const pTok = await tokenFor('wo-pass');

  // ── 1. Admin creates all 5 rules ────────────────────────────────────────
  console.log('\n[1] Admin upserts pricing rules (lahore × 5 classes)');
  for (const [cat, rule] of Object.entries(RULES)) {
    const res = await api(adminTok, 'PUT', `/admin/pricing-rules/lahore/${cat}`, {
      ...rule,
      offerMinRatio: 0.7,
      offerMaxRatio: 2.5,
      active: true,
    });
    check(`PUT lahore_${cat} → 2xx`, res.status < 300, `${res.status} ${JSON.stringify(res.body).slice(0, 150)}`);
  }

  // Estimate calls are rate-limited 10/min/uid — spread across uids.
  const estTokens: Record<string, string> = {};
  const estTok = async (key: string) =>
    (estTokens[key] ??= await tokenFor(`wo-est-${key}`));

  // ── 2. Estimate per category vs formula ─────────────────────────────────
  console.log('\n[2] Estimate per category — fare matches admin rule');
  const fares: Record<string, number> = {};
  let distKm = 0;
  let durMin = 0;
  for (const cat of Object.keys(RULES)) {
    const res = await api(await estTok(cat), 'POST', '/pricing/estimate', {
      pickup: PICKUP,
      destination: DEST,
      category: cat,
      city: 'lahore',
      serviceType: 'ride',
    });
    if (res.status !== 200) {
      check(`estimate ${cat} → 200`, false, `${res.status} ${JSON.stringify(res.body).slice(0, 200)}`);
      continue;
    }
    const d = res.body.data;
    distKm = d.distanceKm;
    durMin = d.durationMin;
    const expected = expectedFare(RULES[cat], d.distanceKm, d.durationMin);
    fares[cat] = d.recommendedFareMinor;
    check(
      `${cat}: fare ${d.recommendedFareMinor} == formula ${expected}`,
      d.recommendedFareMinor === expected,
      `got ${d.recommendedFareMinor} dist=${d.distanceKm} dur=${d.durationMin}`,
    );
    check(
      `${cat}: offer bounds inside [70%,250%]`,
      d.offerBoundMinMinor === Math.round(d.recommendedFareMinor * 0.7) &&
        d.offerBoundMaxMinor === Math.round(d.recommendedFareMinor * 2.5),
    );
  }
  console.log(`  route: ${distKm}km / ${durMin}min`);
  console.log(`  fares: ${JSON.stringify(fares)}`);
  const unique = new Set(Object.values(fares));
  check('all 5 classes price DIFFERENTLY', unique.size === Object.keys(fares).length);

  // ── 3. Admin adjusts a rate → estimate moves ────────────────────────────
  console.log('\n[3] Admin rate adjustment takes effect on new estimates');
  const before = fares.easy;
  const bump = await api(adminTok, 'PUT', '/admin/pricing-rules/lahore/easy', {
    ratePerKm: 90,
  });
  check('bump easy ratePerKm → 2xx', bump.status < 300, `${bump.status}`);
  const after = await api(await estTok('easy2'), 'POST', '/pricing/estimate', {
    pickup: PICKUP,
    destination: DEST,
    category: 'easy',
    city: 'lahore',
    serviceType: 'ride',
  });
  const expectedAfter = expectedFare(
    { ...RULES.easy, ratePerKm: 90 },
    after.body.data?.distanceKm ?? 0,
    after.body.data?.durationMin ?? 0,
  );
  check(
    `easy fare moved ${before} → ${after.body.data.recommendedFareMinor}`,
    after.body.data.recommendedFareMinor === expectedAfter &&
      after.body.data.recommendedFareMinor > before,
    `${JSON.stringify(after.body.data).slice(0, 200)}`,
  );

  // ── 4. Inactive rule fails closed ───────────────────────────────────────
  console.log('\n[4] Inactive rule → estimate refused');
  await api(adminTok, 'PUT', '/admin/pricing-rules/lahore/executive', { active: false });
  const off = await api(await estTok('exec'), 'POST', '/pricing/estimate', {
    pickup: PICKUP,
    destination: DEST,
    category: 'executive',
    city: 'lahore',
    serviceType: 'ride',
  });
  check('inactive executive rule → estimate blocked', off.status !== 200, `${off.status} ${JSON.stringify(off.body).slice(0, 150)}`);
  await api(adminTok, 'PUT', '/admin/pricing-rules/lahore/executive', { active: true });

  // ── 5. womenOnly rides use the SAME category pricing ────────────────────
  // womenOnly is a ride-create flag — estimate is category-keyed by design.
  // Full chain: estimate → real snapshot → women-only create → stored fare.
  console.log('\n[5] Women-only create uses the same per-category snapshot pricing');
  const woEst = await api(await estTok('breeze'), 'POST', '/pricing/estimate', {
    pickup: PICKUP,
    destination: DEST,
    category: 'breeze',
    city: 'lahore',
    serviceType: 'ride',
  });
  check('estimate breeze (women-only path) → 200', woEst.status === 200, `${woEst.status}`);
  if (woEst.status === 200) {
    const snapId = woEst.body.data.pricingSnapshotId;
    const offer = woEst.body.data.recommendedFareMinor;
    // Dedicated passenger so the one-active-ride rule can't collide.
    const cTok = await tokenFor('wo-price-pass');
    await auth.getUser('wo-price-pass').catch(() => auth.createUser({ uid: 'wo-price-pass' }));
    await db.collection('users').doc('wo-price-pass').set(
      { uid: 'wo-price-pass', role: 'passenger', driverStatus: 'none', isActive: true, banned: false, homeCity: 'lahore' },
      { merge: true },
    );
    const prev = await db.collection('rides').where('passengerId', '==', 'wo-price-pass').get();
    for (const d of prev.docs) {
      const st = d.data().state;
      if (!['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(st)) {
        await api(cTok, 'POST', `/rides/${d.id}/cancel`, {});
      }
    }
    const create = await api(cTok, 'POST', '/rides', {
      pickup: PICKUP,
      destination: DEST,
      category: 'breeze',
      city: 'lahore',
      serviceType: 'ride',
      womenOnly: true,
      pricingSnapshotId: snapId,
      passengerOfferMinor: offer,
      passengerCount: 1,
      paymentMethod: 'CASH',
    }, `wo-price-${Date.now()}`);
    check(
      'women-only create → ride stores the breeze snapshot fare',
      (create.status === 200 || create.status === 201) &&
        create.body.data.recommendedFareMinor === fares.breeze &&
        create.body.data.womenOnly === true,
      `${create.status} ${JSON.stringify(create.body).slice(0, 250)}`,
    );
    // Cleanup so re-runs don't collide on one-active-ride.
    if (create.status === 200 || create.status === 201) {
      await api(cTok, 'POST', `/rides/${create.body.data.rideId}/cancel`, {});
    }
  }

  console.log(`\n══════ ${passed} passed, ${failed} failed ══════`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('crashed:', e);
  process.exit(1);
});
