process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const db = getFirestore();
  const rideId = '6d361db7-f2d7-4f25-8fb9-859b218849c3';
  const sub = await db.collection('rides').doc(rideId).collection('offers').get();
  console.log('subcollection offers:', sub.docs.length, sub.docs.map(d => `${d.id}:${d.data().status}:${d.data().type}`).join(', '));
  const top = await db.collection('offers').where('rideId', '==', rideId).get().catch(() => null);
  if (top) console.log('top-level offers:', top.docs.length, top.docs.map(d => `${d.id}:${d.data().status}`).join(', '));
  process.exit(0);
})();
