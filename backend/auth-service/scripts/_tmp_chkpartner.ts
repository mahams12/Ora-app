process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const au = await getAuth().getUserByPhoneNumber('+923007778999');
  const doc = await db.collection('users').doc(au.uid).get();
  const u = doc.data()!;
  const cargo = (u.vendorApplications as any)?.cargo;
  console.log('uid:', au.uid);
  console.log(JSON.stringify({status: cargo?.status, details: cargo?.details, photoLen: String(cargo?.vehiclePhotoData||'').length, photoHead: String(cargo?.vehiclePhotoData||'').slice(0,40), operatingRole: u.operatingRole ?? null, activeMode: u.activeMode ?? null}, null, 1));
}
main();
