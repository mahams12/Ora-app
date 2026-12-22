process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth = getAuth(); const db = getFirestore();
const u = await auth.getUserByPhoneNumber('+923001110107');
const d = (await db.collection('users').doc(u.uid).get()).data();
console.log(JSON.stringify({uid:u.uid, name:d?.displayName, role:d?.role, operatingRole:d?.operatingRole,
  cargo:d?.vendorApplications?.cargo}, null, 2));
