process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rides').doc('3ad18951-b678-4349-a68f-5fa3ce55544f').collection('offers').get();
for (const d of snap.docs) console.log(d.id, JSON.stringify(d.data()).slice(0,400));
process.exit(0);
