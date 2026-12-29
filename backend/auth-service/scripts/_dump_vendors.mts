process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
console.log('=== vendors docs ===');
for (const d of (await db.collection('vendors').get()).docs)
  console.log(d.id, JSON.stringify(d.data()));
console.log('=== users with vendorApplications ===');
for (const d of (await db.collection('users').get()).docs) {
  const va = d.data().vendorApplications;
  if (va) console.log(d.id, d.data().phoneNumber, JSON.stringify(Object.keys(va)));
}
