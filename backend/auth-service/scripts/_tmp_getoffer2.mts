process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rideOffers').where('rideId','==','3ad18951-b678-4349-a68f-5fa3ce55544f').get();
for (const d of snap.docs) { const f=d.data(); console.log(d.id,'|',f.status,'|',f.type,'|',f.amountMinor,'| driver:',f.driverId); }
process.exit(0);
