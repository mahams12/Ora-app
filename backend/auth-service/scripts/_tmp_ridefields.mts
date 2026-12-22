process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
for (const id of ['3ad18951-b678-4349-a68f-5fa3ce55544f','b5bda93f-2eee-4917-bc61-7681479f8e25','0aeee46b-f8bd-490e-a797-a537533a523a']) {
  const d = await db.collection('rides').doc(id).get();
  const f = d.data()!;
  console.log(id.slice(0,8), '| status:', f.status ?? f.state, '| passenger:', f.passengerId ?? f.userId, '| assignedDriver:', f.assignedDriverId ?? f.driverId);
  const offers = await d.ref.collection('offers').get();
  console.log('  offers:', offers.docs.map(o=>`${o.id.slice(0,8)}:${o.data().status}:${o.data().amountMinor}`).join(', ') || 'none');
}
process.exit(0);
