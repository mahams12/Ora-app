process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const rides = await db.collection('rides').get();
  for (const d of rides.docs) {
    const r = d.data();
    console.log('ride', d.id.slice(0, 8), r.state, r.serviceType, 'pax:', String(r.passengerId).slice(0, 22));
  }
  const offers = await db.collection('rideOffers').get();
  for (const d of offers.docs) {
    const o = d.data();
    console.log('offer', o.type, o.status, o.amountMinor, 'ride:', String(o.rideId).slice(0, 8));
  }
}
main();
