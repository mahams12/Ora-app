/**
 * Women-Only rides — emulator e2e.
 *
 * Flow: admin flags a woman driver → both drivers online → passenger books
 * a women-only ride → unflagged driver can't discover/offer/get invited;
 * flagged woman driver can → passenger accepts her offer.
 *
 * Run: npx tsx scripts/_tmp_women_only_e2e.mts  (local emulator stack up)
 */
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';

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
const WORKER = 'local-dev-worker-token-xx';
const ADMIN_UID = 'MCZwHZEBqFDLFAUgEiFX9aKHCeqt'; // devin-admin@ora.local
const PICKUP = { lat: 31.52, lng: 74.35 };

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name} ${detail}`);
  }
}

async function tokenFor(uid: string): Promise<string> {
  const custom = await auth.createCustomToken(uid);
  const r = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const j = (await r.json()) as { idToken?: string };
  if (!j.idToken) throw new Error(`token mint failed for ${uid}`);
  return j.idToken;
}

async function ensureUser(uid: string, phone: string, displayName: string) {
  try {
    await auth.getUser(uid);
  } catch {
    await auth.createUser({ uid, phoneNumber: phone, displayName });
  }
}

async function api(
  token: string | null,
  method: string,
  path: string,
  body?: Record<string, unknown>,
  idem?: string,
) {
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
  try {
    json = await r.json();
  } catch {}
  return { status: r.status, body: json };
}

const idem = (s: string) =>
  `wo-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${s}`;

async function goOnline(token: string, lat: number, lng: number) {
  return api(token, 'POST', '/location/update', {
    locationSeq: 1,
    locationStreamId: `wo-${Math.random().toString(36).slice(2, 8)}`,
    lat,
    lng,
    accuracy: 5,
    heading: 0,
    speed: 0,
    provider: 'e2e',
    timestamp: Date.now(),
  });
}

async function main() {
  // ── 0. Accounts + docs ──────────────────────────────────────────────────
  await ensureUser('wo-pass', '+923009900001', 'WO Passenger');
  await ensureUser('wo-woman', '+923009900002', 'WO Woman Driver');
  await ensureUser('wo-man', '+923009900003', 'WO Male Driver');

  await db.collection('users').doc('wo-pass').set(
    {
      uid: 'wo-pass',
      phoneNumber: '+923009900001',
      displayName: 'WO Passenger',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      homeCity: 'lahore',
    },
    { merge: true },
  );
  for (const uid of ['wo-woman', 'wo-man']) {
    await db.collection('users').doc(uid).set(
      {
        uid,
        phoneNumber: uid === 'wo-woman' ? '+923009900002' : '+923009900003',
        displayName: uid === 'wo-woman' ? 'WO Woman Driver' : 'WO Male Driver',
        role: 'driver',
        driverStatus: 'approved',
        isActive: true,
        banned: false,
        homeCity: 'lahore',
      },
      { merge: true },
    );
    await db.collection('drivers').doc(uid).set(
      {
        driverId: uid,
        userId: uid,
        vehicle: { category: 'easy' },
        availabilityState: 'online',
        homeCity: 'lahore',
        // start clean — flag applied via the admin PATCH below
        womenOnly: false,
      },
      { merge: true },
    );
  }
  await db.collection('pricingSnapshots').doc('snap-wo').set({
    snapshotId: 'snap-wo',
    recommendedFareMinor: 25000,
    offerBoundMinMinor: 15000,
    offerBoundMaxMinor: 80000,
    currency: 'PKR',
    pricingRulesVersion: 'e2e-v1',
    computedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    inputs: { distanceKm: 5.2, durationMin: 18 },
  });

  // Clean stale state from previous runs — a lingering active ride blocks
  // create (one-active-ride-per-passenger guard).
  const TERMINAL = new Set([
    'RIDE_COMPLETED',
    'RETURNED',
    'RIDE_CLOSED',
    'CANCELLED',
    'EXPIRED',
    'NO_SHOW',
  ]);
  for (const pid of ['wo-pass', 'wo-pass2']) {
    const stale = await db
      .collection('rides')
      .where('passengerId', '==', pid)
      .get();
    for (const d of stale.docs) {
      if (!TERMINAL.has(d.get('state'))) {
        await d.ref.set(
          { state: 'RIDE_CLOSED', closedAt: new Date().toISOString() },
          { merge: true },
        );
      }
    }
    await db.collection('passengerActiveRides').doc(pid).delete().catch(() => {});
  }

  const pTok = await tokenFor('wo-pass');
  const wTok = await tokenFor('wo-woman');
  const mTok = await tokenFor('wo-man');
  const adminTok = await tokenFor(ADMIN_UID);

  // Second passenger for the regression ride — one active ride per
  // passenger, so wo-pass can't book a second while hers is live.
  await ensureUser('wo-pass2', '+923009900004', 'WO Passenger 2');
  await db.collection('users').doc('wo-pass2').set(
    {
      uid: 'wo-pass2',
      phoneNumber: '+923009900004',
      displayName: 'WO Passenger 2',
      role: 'passenger',
      driverStatus: 'none',
      isActive: true,
      banned: false,
      homeCity: 'lahore',
    },
    { merge: true },
  );
  const p2Tok = await tokenFor('wo-pass2');

  // Ensure the dev admin is an operator in this emulator namespace (data
  // resets between emulator boots — idempotent re-seed).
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

  // ── 1. Admin flags the woman driver ─────────────────────────────────────
  console.log('\n[1] Admin PATCH womenOnly on the woman driver');
  const patch = await api(adminTok, 'PATCH', '/admin/drivers/wo-woman', {
    womenOnly: true,
  });
  check('PATCH /admin/drivers/wo-woman → 2xx', patch.status < 300, `${patch.status} ${JSON.stringify(patch.body).slice(0, 200)}`);
  const drv = await db.collection('drivers').doc('wo-woman').get();
  check('drivers/wo-woman.womenOnly === true', drv.get('womenOnly') === true, JSON.stringify(drv.get('womenOnly')));
  const drvMan = await db.collection('drivers').doc('wo-man').get();
  check('drivers/wo-man stays unflagged', drvMan.get('womenOnly') !== true);

  // ── 2. Both drivers online near the pickup ──────────────────────────────
  console.log('\n[2] Drivers online near pickup');
  const onW = await goOnline(wTok, PICKUP.lat, PICKUP.lng + 0.001);
  const onM = await goOnline(mTok, PICKUP.lat, PICKUP.lng + 0.002);
  check('woman driver location update', onW.status === 200, `${onW.status} ${JSON.stringify(onW.body).slice(0, 150)}`);
  check('male driver location update', onM.status === 200, `${onM.status} ${JSON.stringify(onM.body).slice(0, 150)}`);

  // ── 3. Passenger books a women-only ride ────────────────────────────────
  console.log('\n[3] Passenger creates women-only ride');
  const create = await api(
    pTok,
    'POST',
    '/rides',
    {
      pickup: { ...PICKUP, address: 'WO Pickup' },
      destination: { lat: 31.53, lng: 74.36, address: 'WO Dest' },
      city: 'lahore',
      category: 'easy',
      serviceType: 'ride',
      womenOnly: true,
      passengerOfferMinor: 25000,
      pricingSnapshotId: 'snap-wo',
      paymentMethod: 'CASH',
      passengerCount: 1,
    },
    idem('create'),
  );
  check('create women-only ride → 201', create.status === 201, `${create.status} ${JSON.stringify(create.body).slice(0, 300)}`);
  const rideId = create.body?.data?.rideId as string;
  check('response echoes womenOnly', create.body?.data?.womenOnly === true);
  if (!rideId) {
    console.log('  (aborting downstream checks — no ride created)');
    console.log(`\n══════ ${passed} passed, ${failed} failed ══════`);
    process.exit(1);
  }

  // ── 4. Discovery gate ───────────────────────────────────────────────────
  // A driver holding a live invite sees the ride as an invite card — it is
  // deliberately excluded from /rides/open. Visibility = open ∪ invited.
  console.log('\n[4] Discovery (open ∪ invited)');
  await new Promise((r) => setTimeout(r, 800));
  const openM = await api(mTok, 'GET', '/rides/open');
  const openW = await api(wTok, 'GET', '/rides/open');
  const invM0 = await api(mTok, 'GET', '/rides/invited');
  const invW0 = await api(wTok, 'GET', '/rides/invited');
  const mIds = new Set([
    ...(openM.body?.data?.rides ?? []).map((r: any) => r.rideId),
    ...(invM0.body?.data?.items ?? []).map((i: any) => i.rideId),
  ]);
  const wIds = new Set([
    ...(openW.body?.data?.rides ?? []).map((r: any) => r.rideId),
    ...(invW0.body?.data?.items ?? []).map((i: any) => i.rideId),
  ]);
  check('unflagged driver CANNOT see women-only ride', !mIds.has(rideId), `mIds has it: ${mIds.has(rideId)}`);
  check('woman driver CAN see women-only ride', wIds.has(rideId));
  const wItem =
    (openW.body?.data?.rides ?? []).find((r: any) => r.rideId === rideId) ??
    (invW0.body?.data?.items ?? []).find((i: any) => i.rideId === rideId);
  check('women-only flag serialized to driver', wItem?.womenOnly === true, JSON.stringify(wItem?.womenOnly));

  // ── 5. Offer gate ───────────────────────────────────────────────────────
  console.log('\n[5] Offer submission');
  const offerM = await api(
    mTok,
    'POST',
    `/rides/${rideId}/offers`,
    { type: 'DRIVER_COUNTEROFFER', amountMinor: 26000, expectedRequestVersion: 1 },
    idem('offer-m'),
  );
  check('unflagged driver offer → 422 DRIVER_NOT_ELIGIBLE', offerM.status === 422, `${offerM.status} ${JSON.stringify(offerM.body).slice(0, 200)}`);
  const offerW = await api(
    wTok,
    'POST',
    `/rides/${rideId}/offers`,
    { type: 'DRIVER_COUNTEROFFER', amountMinor: 26000, expectedRequestVersion: 1 },
    idem('offer-w'),
  );
  check('woman driver offer → 201', offerW.status === 201, `${offerW.status} ${JSON.stringify(offerW.body).slice(0, 300)}`);
  const offerId = offerW.body?.data?.offerId as string;

  // ── 6. Dispatch wave + invited list ─────────────────────────────────────
  console.log('\n[6] Dispatch wave');
  const tickRes = await fetch(`${API}/internal/rides/${rideId}/dispatch-tick`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Ora-Worker-Token': WORKER },
    body: '{}',
  });
  const tickBody = await tickRes.json().catch(() => null);
  const waveDriverIds = tickBody?.data?.driverIds ?? [];
  check('dispatch tick 2xx', tickRes.status < 300, `${tickRes.status} ${JSON.stringify(tickBody).slice(0, 200)}`);
  if (tickBody?.data?.outcome === 'wave_completed') {
    check('wave invited only the flagged woman', JSON.stringify(waveDriverIds.sort()) === JSON.stringify(['wo-woman']), JSON.stringify(waveDriverIds));
  } else {
    console.log(`  (tick outcome: ${tickBody?.data?.outcome} — wave may have already fired at create)`);
  }
  const invW = await api(wTok, 'GET', '/rides/invited');
  const invM = await api(mTok, 'GET', '/rides/invited');
  const invWItem = (invW.body?.data?.items ?? []).find((i: any) => i.rideId === rideId);
  const invMItem = (invM.body?.data?.items ?? []).find((i: any) => i.rideId === rideId);
  check('woman invite exists + womenOnly badge', invWItem?.womenOnly === true, JSON.stringify(invWItem?.womenOnly));
  check('unflagged driver has NO invite', !invMItem);

  // ── 7. Passenger accepts the woman's offer ──────────────────────────────
  console.log('\n[7] Offer acceptance');
  const rideNow = await api(pTok, 'GET', `/rides/${rideId}`);
  const select = await api(
    pTok,
    'POST',
    `/rides/${rideId}/offers/${offerId}/select`,
    { expectedVersion: rideNow.body?.data?.version ?? 2 },
    idem('select'),
  );
  check('select woman driver → DRIVER_ASSIGNED', select.status === 200 && select.body?.data?.state === 'DRIVER_ASSIGNED', `${select.status} ${JSON.stringify(select.body).slice(0, 250)}`);
  check('assignedDriverId is the woman', select.body?.data?.assignedDriverId === 'wo-woman');

  // ── 8. Regression: normal ride still open to everyone ───────────────────
  console.log('\n[8] Regression — normal ride unaffected');
  const normal = await api(
    p2Tok,
    'POST',
    '/rides',
    {
      pickup: { ...PICKUP, address: 'Normal Pickup' },
      destination: { lat: 31.53, lng: 74.36, address: 'Normal Dest' },
      city: 'lahore',
      category: 'easy',
      serviceType: 'ride',
      passengerOfferMinor: 25000,
      pricingSnapshotId: 'snap-wo',
      paymentMethod: 'CASH',
      passengerCount: 1,
    },
    idem('create-normal'),
  );
  check('normal ride → 201', normal.status === 201);
  const normalId = normal.body?.data?.rideId as string;
  await new Promise((r) => setTimeout(r, 500));
  const openM2 = await api(mTok, 'GET', '/rides/open');
  const invM2 = await api(mTok, 'GET', '/rides/invited');
  const mIds2 = (openM2.body?.data?.rides ?? []).map((r: any) => r.rideId);
  check(
    'unflagged driver sees normal ride',
    mIds2.includes(normalId) ||
      (invM2.body?.data?.items ?? []).some((i: any) => i.rideId === normalId),
  );
  const offerM2 = await api(
    mTok,
    'POST',
    `/rides/${normalId}/offers`,
    { type: 'DRIVER_COUNTEROFFER', amountMinor: 26000, expectedRequestVersion: 1 },
    idem('offer-m2'),
  );
  check('unflagged driver CAN offer on normal ride → 201', offerM2.status === 201, `${offerM2.status} ${JSON.stringify(offerM2.body).slice(0, 200)}`);

  console.log(`\n══════ ${passed} passed, ${failed} failed ══════`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('E2E crashed:', e);
  process.exit(1);
});
