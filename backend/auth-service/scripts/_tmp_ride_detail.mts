process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
for (const id of ['478f8260','8d24114f','f1f08f4c']) {
  const snap = await db.collection('rides').where('__name__','>=',id).limit(1).get();
}
const snap = await db.collection('rides').get();
for (const d of snap.docs) {
  const r = d.data() as any;
  if (!d.id.startsWith('478f8260') && !d.id.startsWith('8d24114f')) continue;
  console.log('===', d.id);
  console.log(JSON.stringify({state:r.state, serviceType:r.serviceType, category:r.category, createdAt:r.createdAt, updatedAt:r.updatedAt, cancelledAt:r.cancelledAt, cancelReason:r.cancelReason, cancelledBy:r.cancelledBy, passengerId:r.passengerId, expiresAt:r.expiresAt, dispatchState:r.dispatchState}, null, 1));
}
