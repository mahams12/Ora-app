process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('users').get();
for (const d of snap.docs) {
  const f = d.data();
  console.log(d.id, '|', f.phoneNumber ?? '', '|', f.displayName ?? '', '| vendorApp:', !!f.vendorApplications);
}
process.exit(0);
