process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rides').orderBy('createdAt','desc').limit(10).get();
for (const d of snap.docs) {
  const r = d.data() as any;
  console.log(r.createdAt, '|', d.id.slice(0,8), '|', r.state, '|', r.serviceType, '|', r.category, '| passenger:', (r.passengerId||'').slice(0,8), '| driver:', (r.assignedDriverId||'-').slice(0,8));
}
