process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST ??= '127.0.0.1:9000';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('users').get();
console.log('total user docs:', snap.size);
for (const d of snap.docs) {
  const u = d.data() as any;
  const cargo = u.vendorApplications?.cargo;
  console.log(d.id, '| phone:', u.phoneNumber ?? u.phone ?? '-', '| role:', u.role, '| opRole:', u.operatingRole, '| drvStatus:', u.driverStatus, '| cargo:', cargo?.status ?? '-', cargo?.details?.vehicleType ?? '-');
}
const auth = getAuth();
const list = await auth.listUsers(50);
for (const r of list.users) console.log('auth:', r.uid, r.phoneNumber ?? '-');
