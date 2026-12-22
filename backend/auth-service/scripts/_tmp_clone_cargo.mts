process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const SRC = 'fdPWLBUzmaPqiAJ5kn6BEm39VJZK';
const DST = 'gUNh6x21ZTcGtPU3xNnd9fM2NoJ9';
const src = (await db.collection('users').doc(SRC).get()).data() as any;
const dstRef = db.collection('users').doc(DST);
const dst = (await dstRef.get()).data() as any;
const cargo = src.vendorApplications?.cargo;
if (!cargo) throw new Error('source has no cargo app');
// Strip bulky document payloads — clone status/details/metadata only.
const cloned: any = { ...cargo };
if (cloned.documents) cloned.documents = Object.fromEntries(Object.keys(cloned.documents).map(k => [k, '[omitted']));
await dstRef.set({
  vendorApplications: { cargo: cloned },
  operatingRole: 'logistics_partner',
  updatedAt: FieldValue.serverTimestamp(),
}, { merge: true });
const after = (await dstRef.get()).data() as any;
console.log('DST cargo.status:', after.vendorApplications?.cargo?.status);
console.log('DST vehicleType:', after.vendorApplications?.cargo?.details?.vehicleType);
console.log('DST operatingRole:', after.operatingRole);
console.log('DST role:', after.role);
