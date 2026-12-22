process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const prof = 'data:image/png;base64,' + readFileSync('/tmp/profile_b64.txt', 'utf8');
  const veh = 'data:image/png;base64,' + readFileSync('/tmp/vehicle_b64.txt', 'utf8');
  const offers = await db.collection('rideOffers').where('rideId', '==', 'c7cc1c75-7f39-4e80-a9ae-7fe00913e171').get();
  for (const d of offers.docs) {
    const o = d.data();
    const snap = { ...(o['driverSnapshot'] as Record<string, unknown>) };
    snap['profilePhotoUrl'] = prof;
    snap['vehiclePhotoUrl'] = veh;
    await d.ref.update({ driverSnapshot: snap });
    console.log('offer snapshot patched', d.id.slice(0, 30));
  }
}
main();
