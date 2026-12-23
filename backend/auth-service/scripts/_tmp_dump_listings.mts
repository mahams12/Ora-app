import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
const db = getFirestore(initializeApp({ projectId: 'ora-app-d8112' }));
const s = await db.collection('serviceListings').get();
s.docs.forEach(d => console.log(d.id, JSON.stringify({ status: d.data().status, cat: d.data().categoryId, sub: d.data().subcategoryId, city: d.data().city, title: d.data().title, vendor: d.data().vendorId })));
