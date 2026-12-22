import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
const db = getFirestore(initializeApp({ projectId: 'ora-app-d8112' }));
const s = await db.collection('users').orderBy('updatedAt', 'desc').limit(15).get();
s.docs.forEach(d => {
  const u = d.data();
  console.log(d.id, '|', u.displayName, '|', u.phone, '| role:', u.role, '| vendors:', JSON.stringify(Object.keys(u.vendorApplications ?? {})));
});
const v = await db.collection('vendors').get();
console.log('--- vendors ---');
v.docs.forEach(d => console.log(d.id, d.data().status, JSON.stringify(d.data().approvedCategories)));
