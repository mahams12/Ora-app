// Test-state setup for the device acceptance round — authorized emulator
// mechanisms only: admin config API + real top-up flow with internal resolve.
import { initializeApp, getApps, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'node:fs';

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
const app = getApps().length ? getApps()[0] : initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore(app);
const auth = getAuth(app);
const BASE = 'http://127.0.0.1:8080';
const WORKER = (readFileSync('.env', 'utf8').match(/^ORA_INTERNAL_WORKER_TOKEN=(.+)$/m)?.[1] ?? '').trim();
const VENDOR = 'xJko4ovEZWfhRb2PVhrASzdcBXQX';

async function tokenFor(uid: string) {
  const custom = await auth.createCustomToken(uid);
  const res = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: custom, returnSecureToken: true }) });
  return ((await res.json()) as { idToken: string }).idToken;
}

// align the fixture vendor's user doc with its approved vendor record so the
// wallet partner-gate (which reads users/{uid}.vendorApplications) passes —
// same shape real approval produces.
await db.collection('users').doc(VENDOR).set(
  { vendorApplications: { rental: { status: 'approved' } } },
  { merge: true },
);
console.log('vendorApplications aligned on user doc');

// fee = 75 points via admin API
const adminSignin = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
  { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.local', password: 'pass12345', returnSecureToken: true }) });
const adminTok = ((await adminSignin.json()) as { idToken: string }).idToken;
const putCfg = await fetch(`${BASE}/v1/admin/wallet-config`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${adminTok}` },
  body: JSON.stringify({ rentalListingFeePoints: 75 }),
});
console.log('fee config PUT:', putCfg.status, JSON.stringify((await putCfg.json())?.data?.rentalListingFeePoints));

// vendor top-up 200 points via the real flow
const vendorTok = await tokenFor(VENDOR);
const mk = await fetch(`${BASE}/v1/wallet/topups`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${vendorTok}`, 'Idempotency-Key': `devsetup-${Date.now()}` },
  body: JSON.stringify({ kind: 'credit', points: 200, method: 'easypaisa', reference: 'device-acceptance-round' }),
});
const topup = (await mk.json())?.topup;
console.log('topup create:', mk.status, topup?.status, topup?.topupId);
const res = await fetch(`${BASE}/v1/internal/wallet/topups/${topup?.topupId}/resolve`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'X-Ora-Worker-Token': WORKER },
  body: JSON.stringify({ action: 'approve', resolvedBy: 'device-acceptance-setup' }),
});
console.log('topup resolve:', res.status);
const w = await fetch(`${BASE}/v1/wallet`, { headers: { authorization: `Bearer ${vendorTok}` } });
const wj = await w.json();
console.log(`VENDOR WALLET: points=${wj.points} fee-config=${wj.config?.rentalListingFeePoints}pts`);
await deleteApp(app);
