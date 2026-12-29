/**
 * Dispatch-wave pooling proof — the final gap.
 *
 * Verifies that when a pooled request is created near online drivers, the
 * server-side dispatch wave actually INVITES drivers of every pooled class:
 *   - six_seater request near {6s, van, bus, easy} drivers → wave invites
 *     6s + van, excludes bus + easy.
 *   - bus request → wave invites bus driver only.
 *
 * Drivers push geo via POST /v1/location/update (same path the app uses);
 * ride create fires RIDE_CREATE_DISPATCH_KICK → rideDispatchWaves doc.
 *
 * Run: npx tsx scripts/_tmp_dispatch_pool_proof.mts
 */
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp({ projectId: 'ora-app-d8112' });
const auth = getAuth();
const db = getFirestore();
const API = 'http://localhost:8080/v1';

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

const HERE = { lat: 31.5100, lng: 74.3400 };      // pickup point
const NEAR = { lat: 31.5105, lng: 74.3405 };      // ~70m away — every driver sits here

async function pushGeo(uid: string, tok: string) {
  const res = await api(tok, 'POST', '/location/update', {
    locationStreamId: `disp-${uid}-${Date.now()}`,
    locationSeq: 1,
    lat: NEAR.lat,
    lng: NEAR.lng,
    accuracy: 10,
    heading: 0,
    speed: 0,
    provider: 'gps',
    timestamp: Date.now(),
  });
  return res;
}

async function wavesFor(rideId: string): Promise<any[]> {
  const snap = await db.collection('rideDispatchWaves')
    .where('rideId', '==', rideId).get();
  return snap.docs.map((d) => d.data());
}

async function waitForWave(rideId: string, ms = 15000): Promise<any[]> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const w = await wavesFor(rideId);
    if (w.length > 0) return w;
    await new Promise((r) => setTimeout(r, 700));
  }
  return [];
}

async function main() {
  // Drivers are already seeded + online from the pool e2e (re-online idempotently).
  const drivers = ['lg-drv-6s', 'lg-drv-van', 'lg-drv-bus', 'lg-drv-easy'] as const;
  const toks: Record<string, string> = {};
  console.log('\n[1] Drivers online + geo pushed beside the pickup');
  for (const uid of drivers) {
    const tok = await tokenFor(uid);
    toks[uid] = tok;
    await api(tok, 'POST', '/drivers/go-online', {});
    const geo = await pushGeo(uid, tok);
    check(`${uid} geo write → 2xx`, geo.status < 300, `${geo.status} ${JSON.stringify(geo.body).slice(0, 160)}`);
  }

  // ── 2. six_seater request → pooled wave ─────────────────────────────────
  console.log('\n[2] six_seater request → dispatch wave invites pool classes');
  const pTok = await tokenFor('lg-pass-6s');
  const prev = await db.collection('rides').where('passengerId', '==', 'lg-pass-6s').get();
  for (const d of prev.docs) {
    if (!['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(d.data().state)) {
      await api(pTok, 'POST', `/rides/${d.id}/cancel`, {}, `pc-${d.id}-${Date.now()}`);
    }
  }
  const est = await api(pTok, 'POST', '/pricing/estimate', {
    pickup: HERE, destination: { lat: 31.49, lng: 74.30 },
    category: 'six_seater', city: 'lahore', serviceType: 'ride',
  });
  check('estimate → 200', est.status === 200, `${est.status}`);
  const create = await api(pTok, 'POST', '/rides', {
    pickup: HERE, destination: { lat: 31.49, lng: 74.30 },
    category: 'six_seater', city: 'lahore', serviceType: 'ride',
    pricingSnapshotId: est.body.data.pricingSnapshotId,
    passengerOfferMinor: est.body.data.recommendedFareMinor,
    passengerCount: 5, paymentMethod: 'CASH',
  }, `disp-6s-${Date.now()}`);
  check('six_seater ride created', create.status < 300, `${create.status} ${JSON.stringify(create.body).slice(0, 200)}`);
  const rideId6 = create.body.data.rideId;

  const waves = await waitForWave(rideId6);
  check('dispatch wave exists for six_seater request', waves.length > 0,
    'no wave within 15s');
  const invited = new Set(waves.flatMap((w) => w.driverIds ?? []));
  console.log(`  wave invited: ${[...invited].join(', ') || '(none)'}`);
  check('wave INVITES the six_seater driver', invited.has('lg-drv-6s'));
  check('wave INVITES the van driver (pooled)', invited.has('lg-drv-van'));
  check('wave does NOT invite the bus driver', !invited.has('lg-drv-bus'));
  check('wave does NOT invite the easy driver', !invited.has('lg-drv-easy'));

  // ── 3. bus request → standalone wave ────────────────────────────────────
  console.log('\n[3] bus request → wave invites bus driver only');
  const pbTok = await tokenFor('lg-pass-bus');
  const prevB = await db.collection('rides').where('passengerId', '==', 'lg-pass-bus').get();
  for (const d of prevB.docs) {
    if (!['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(d.data().state)) {
      await api(pbTok, 'POST', `/rides/${d.id}/cancel`, {}, `pb-${d.id}-${Date.now()}`);
    }
  }
  const estB = await api(pbTok, 'POST', '/pricing/estimate', {
    pickup: HERE, destination: { lat: 31.49, lng: 74.30 },
    category: 'bus', city: 'lahore', serviceType: 'ride',
  });
  const createB = await api(pbTok, 'POST', '/rides', {
    pickup: HERE, destination: { lat: 31.49, lng: 74.30 },
    category: 'bus', city: 'lahore', serviceType: 'ride',
    pricingSnapshotId: estB.body.data.pricingSnapshotId,
    passengerOfferMinor: estB.body.data.recommendedFareMinor,
    passengerCount: 20, paymentMethod: 'CASH',
  }, `disp-bus-${Date.now()}`);
  check('bus ride created', createB.status < 300, `${createB.status}`);
  const busRideId = createB.body.data.rideId;
  const wavesB = await waitForWave(busRideId);
  check('dispatch wave exists for bus request', wavesB.length > 0, 'no wave within 15s');
  const invitedB = new Set(wavesB.flatMap((w) => w.driverIds ?? []));
  console.log(`  wave invited: ${[...invitedB].join(', ') || '(none)'}`);
  check('wave INVITES the bus driver', invitedB.has('lg-drv-bus'));
  check('wave does NOT invite pooled classes', !invitedB.has('lg-drv-6s') && !invitedB.has('lg-drv-van'));

  // cleanup
  await api(pTok, 'POST', `/rides/${rideId6}/cancel`, {}, `end-6-${Date.now()}`);
  await api(pbTok, 'POST', `/rides/${busRideId}/cancel`, {}, `end-b-${Date.now()}`);

  console.log(`\n══════ ${passed} passed, ${failed} failed ══════`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => { console.error('crashed:', e); process.exit(1); });
