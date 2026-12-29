process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
for (const uid of ['lg-drv-6s','lg-drv-van','lg-drv-bus','lg-drv-easy']) {
  const snap = await db.collection('rides').where('assignedDriverId','==',uid).get();
  for (const d of snap.docs) {
    const st = d.data().state;
    if (!['CANCELLED','COMPLETED','EXPIRED'].includes(st)) {
      await d.ref.update({ state:'COMPLETED', completedAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
      console.log('completed', uid, d.id, st);
    }
  }
}
