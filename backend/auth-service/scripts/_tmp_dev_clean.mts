process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
for (const id of ['c966c00a-869a-4b5d-b9d0-9c4919591dd1','d93e50a2-53cf-487f-b3bc-e5fb44fcdd54','eae07f1f-5466-4422-a940-f6f78e16c490']) {
  const d = await db.collection('rides').doc(id).get();
  if (d.exists && !['CANCELLED','COMPLETED','EXPIRED'].includes(d.data().state)) {
    await d.ref.update({ state:'CANCELLED', cancelledAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
    console.log('cancelled', id);
  } else console.log(id, d.data()?.state ?? 'missing');
}
