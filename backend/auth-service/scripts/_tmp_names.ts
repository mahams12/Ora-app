process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const db = getFirestore();
  await db.collection('users').doc('4Fq470tbADcjO9S8Vz2x1uMgGOdG').set({ displayName: 'Hamzz', name: 'Hamzz' }, { merge: true });
  await db.collection('users').doc('ZoEr9IsoreW0LXBs79OSNIIcE0ZE').set({ displayName: 'Test Customer', name: 'Test Customer' }, { merge: true });
  const u = await db.collection('users').doc('4Fq470tbADcjO9S8Vz2x1uMgGOdG').get();
  console.log('partner doc keys:', Object.keys(u.data() ?? {}).join(','));
  process.exit(0);
})();
