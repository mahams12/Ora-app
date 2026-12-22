process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const auth = getAuth();
  const db = getFirestore();
  for (const ph of ['+923001111111', '+923003333333']) {
    try {
      const u = await auth.getUserByPhoneNumber(ph);
      console.log(ph, 'uid:', u.uid);
    } catch { console.log(ph, 'NO AUTH USER'); }
  }
  const ride = await db.collection('rides').doc('6d361db7-f2d7-4f25-8fb9-859b218849c3').get();
  if (ride.exists) {
    const r = ride.data()!;
    console.log('ride passengerId:', r.passengerId, 'state:', r.state);
  } else console.log('RIDE MISSING');
  const users = await db.collection('users').get();
  console.log('users:', users.docs.map(d => `${d.id}:${d.data().phoneNumber ?? '?'}`).join(', '));
  process.exit(0);
})();
