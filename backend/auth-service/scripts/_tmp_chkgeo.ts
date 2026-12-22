process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const drivers = await db.collection('drivers').get();
  for (const d of drivers.docs) console.log('drivers/', d.id.slice(0,14), JSON.stringify(d.data()).slice(0,300));
  for (const coll of ['driverGeo','geo','driverPresence','presence']) {
    const snap = await db.collection(coll).get().catch(()=>null);
    if (snap) for (const d of snap.docs) console.log(coll+'/', d.id.slice(0,14), JSON.stringify(d.data()).slice(0,300));
  }
  const cols = await db.listCollections();
  console.log('collections:', cols.map(c=>c.id).join(', '));
}
main();
