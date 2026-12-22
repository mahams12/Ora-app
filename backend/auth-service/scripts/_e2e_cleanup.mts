process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rides')
  .where('passengerId','in',['e2e-passenger','e2e-pass-2','e2e-pass-3','e2e-pass-4','e2e-pass-5','e2e-pass-6','e2e-pass-7','e2e-pass-8','e2e-pass-9','e2e-pass-10','e2e-pass-11','e2e-pass-12','e2e-pass-13','e2e-pass-14','e2e-pass-15','e2e-pass-16'])
  .get();
const active = ['SEARCHING','OFFERS_AVAILABLE','DRIVER_ASSIGNED','DRIVER_EN_ROUTE','DRIVER_ARRIVED','RIDE_STARTED','DELIVERY_FAILED','RETURNING'];
let n=0;
for (const d of snap.docs) {
  const s = d.data().state;
  if (active.includes(s)) { await d.ref.update({state:'CANCELLED', cancelledAt:new Date().toISOString()}); n++; console.log('cancelled', d.id, s); }
}
console.log('cancelled', n, 'stale rides');
