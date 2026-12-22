process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rideDispatchWaves').get();
for (const d of snap.docs) {
  const w = d.data() as any;
  console.log(d.id.slice(0,12), '| ride:', (w.rideId||'').slice(0,8), '| wave:', w.waveNumber, '| invited:', JSON.stringify(w.driverIds ?? w.invitedDriverIds ?? []), '| status:', w.status);
}
console.log('total waves:', snap.size);
