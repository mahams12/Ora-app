process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const ref = db.collection('users').doc('gUNh6x21ZTcGtPU3xNnd9fM2NoJ9');
await ref.set({
  vendorApplications: { cargo: { details: { vehicleType: 'cargo van' } } },
}, { merge: true });
const after = (await ref.get()).data() as any;
console.log('vehicleType:', after.vendorApplications?.cargo?.details?.vehicleType);
