process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const snap = await getFirestore().collection('rides').orderBy('createdAt','desc').limit(1).get();
const d = snap.docs[0];
console.log(d.id, JSON.stringify({status:d.data().status, serviceType:d.data().serviceType, moveGroup:d.data().moveGroup, vehicleCategory:d.data().vehicleCategory, weight:d.data().cargo?.weightKg}, null, 1));
