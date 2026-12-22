process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('rides').orderBy('createdAt','desc').limit(3).get();
for (const d of snap.docs) {
  const f = d.data();
  console.log(d.id, '|', f.serviceType, '|', f.category, '|', f.status, '| city:', f.city);
  console.log('  pickup:', JSON.stringify(f.pickup), 'dest:', JSON.stringify(f.destination));
  console.log('  cargo keys:', f.cargo ? Object.keys(f.cargo) : 'none');
}
process.exit(0);
