import * as admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
const db = admin.firestore();
(async () => {
  const r = await db.collection('rides').doc('86465210-9911-42af-84be-aba505f801d7').get();
  const d = r.data()!;
  console.log('state:', d.state, '| driver:', d.driverId?.slice(0,8), '| agreed:', d.agreedFareMinor);
  process.exit(0);
})();
