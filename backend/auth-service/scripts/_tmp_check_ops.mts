process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
const ops = await db.collection('adminOperators').get();
console.log('operators:', ops.docs.map(d=>d.id).join(', ') || 'NONE');
for (const d of ops.docs.slice(0,5)) console.log(d.id, JSON.stringify(d.data()).slice(0,200));
