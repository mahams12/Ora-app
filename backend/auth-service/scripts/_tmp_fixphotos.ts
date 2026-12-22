process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const prof = 'data:image/png;base64,' + readFileSync('/tmp/profile_b64.txt', 'utf8');
  const veh = 'data:image/png;base64,' + readFileSync('/tmp/vehicle_b64.txt', 'utf8');
  const ref = db.collection('users').doc('redesign-partner-1');
  const doc = await ref.get();
  const data = doc.data()!;
  const apps = data['vendorApplications'] as Record<string, unknown>;
  const cargo = { ...(apps['cargo'] as Record<string, unknown>) };
  cargo['vehiclePhotoData'] = veh;
  apps['cargo'] = cargo;
  await ref.update({ vendorApplications: apps, avatarData: prof });
  console.log('photos updated, veh len', veh.length, 'prof len', prof.length);
}
main();
