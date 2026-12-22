process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const doc = await db.collection('rides').doc('c7cc1c75-7f39-4e80-a9ae-7fe00913e171').get();
  const r = doc.data()!;
  const cargo = r['cargo'] as Record<string, unknown>;
  console.log('cargo keys:', Object.keys(cargo));
  console.log('deliveryTime:', JSON.stringify(cargo['deliveryTime']));
  console.log('deliveryTimePreference:', JSON.stringify(cargo['deliveryTimePreference']));
}
main();
