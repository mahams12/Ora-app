process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { randomUUID } from 'crypto';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const db = getFirestore();
  // expire the existing pending offer directly (driver cannot list/withdraw passenger-scoped offers)
  const rideId = '6d361db7-f2d7-4f25-8fb9-859b218849c3';
  const snap = await db.collection('rides').doc(rideId).collection('offers').where('status', '==', 'PENDING').get();
  for (const d of snap.docs) {
    await d.ref.update({ status: 'WITHDRAWN', withdrawnAt: new Date().toISOString() });
    console.log('withdrew offer', d.id);
  }
  const auth = getAuth();
  const token = await auth.createCustomToken('4Fq470tbADcjO9S8Vz2x1uMgGOdG');
  const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, returnSecureToken: true }),
  });
  const { idToken } = await res.json() as any;
  const create = await fetch(`http://127.0.0.1:8080/v1/rides/${rideId}/offers`, {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json', 'idempotency-key': randomUUID() },
    body: JSON.stringify({ type: 'DRIVER_COUNTEROFFER', amountMinor: 250000 }),
  });
  console.log('new counter-offer Rs2500:', create.status, (await create.text()).slice(0, 200));
  process.exit(0);
})();
