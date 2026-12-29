process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const snap = await getFirestore().collection('walletTopups').get();
for (const d of snap.docs) {
  const t = d.data();
  console.log(d.id, '|', t.kind, t.points, 'pts /', t.amountMinor, '|', t.status, '|', t.userId, '|', t.createdAt);
}
