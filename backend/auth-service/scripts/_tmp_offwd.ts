process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const db = getFirestore();
  const snap = await db.collection('rideOffers').where('rideId', '==', '6d361db7-f2d7-4f25-8fb9-859b218849c3').get();
  console.log('rideOffers:', snap.docs.length);
  for (const d of snap.docs) {
    console.log(d.id, d.data().status, d.data().amountMinor);
    if (d.data().status === 'PENDING') {
      await d.ref.update({ status: 'WITHDRAWN' });
      console.log('  -> withdrawn');
    }
  }
  process.exit(0);
})();
