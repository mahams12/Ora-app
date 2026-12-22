process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const CANON = '4Fq470tbADcjO9S8Vz2x1uMgGOdG';
  const src = await db.collection('users').doc('redesign-partner-1').get();
  if (!src.exists) {
    console.log('no source doc');
    return;
  }
  const data = src.data()!;
  data['uid'] = CANON;
  await db.collection('users').doc(CANON).set(data, { merge: true });
  console.log('partner profile mirrored to canonical uid', CANON);
}
main();
