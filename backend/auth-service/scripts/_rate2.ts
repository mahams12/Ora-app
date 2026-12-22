import * as admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
const db = admin.firestore();
(async () => {
  for (const col of ['rideRatings','ratings','ride_ratings']) {
    const snap = await db.collection(col).get();
    console.log(col, 'docs:', snap.size);
    snap.forEach(d => { const x=d.data(); if ((d.id+JSON.stringify(x)).includes('86465210')) console.log('  ', d.id, JSON.stringify(x).slice(0,300)); });
  }
  const r = await db.collection('rides').doc('86465210-9911-42af-84be-aba505f801d7').get();
  const d = r.data()!;
  console.log('keys:', Object.keys(d).filter(k=>/rat|star|score/i.test(k)), '| state:', d.state);
  process.exit(0);
})();
