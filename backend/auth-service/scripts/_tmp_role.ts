process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const db = getFirestore();
  const u = await db.collection('users').doc('4Fq470tbADcjO9S8Vz2x1uMgGOdG').get();
  const d = u.data()!;
  console.log('role:', d.role, '| operatingRole:', d.operatingRole, '| isActive:', d.isActive);
  console.log('vendorApplications:', JSON.stringify(d.vendorApplications).slice(0, 400));
  process.exit(0);
})();
