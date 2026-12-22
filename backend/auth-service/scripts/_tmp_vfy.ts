process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const offers = await db.collection('rideOffers').where('rideId', '==', '57a58532-95a5-405e-bc05-96cdef9ab8c5').get();
  for (const d of offers.docs) {
    const s = d.data()['driverSnapshot'] as Record<string, unknown>;
    console.log('status', d.data()['status'], 'veh', String(s['vehiclePhotoUrl']).slice(0, 28), 'prof', String(s['profilePhotoUrl']).slice(0, 28));
  }
}
main();
