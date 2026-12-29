process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const snap = await getFirestore().collection('rides').orderBy('createdAt','desc').limit(5).get();
for (const d of snap.docs) {
  const r = d.data();
  console.log(d.id.slice(0,8), '|', r.status, '|', r.request?.serviceType, r.request?.category ?? r.request?.vehicleCategory, '| w:', r.request?.cargo?.weightKg ?? '-', '|', r.createdAt);
}
