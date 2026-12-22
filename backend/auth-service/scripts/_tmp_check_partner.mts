process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST ??= '127.0.0.1:9000';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('users').where('vendorApplications.cargo','!=',null).get();
for (const d of snap.docs) {
  const u = d.data() as any;
  const cargo = u.vendorApplications?.cargo;
  console.log('uid:', d.id);
  console.log('  phone:', u.phoneNumber ?? u.phone ?? '?');
  console.log('  role:', u.role, '| operatingRole:', u.operatingRole, '| driverStatus:', u.driverStatus, '| online:', u.isOnline ?? u.availability);
  console.log('  cargo.status:', cargo?.status, '| vehicleType:', cargo?.details?.vehicleType);
}
console.log('docs:', snap.size);
