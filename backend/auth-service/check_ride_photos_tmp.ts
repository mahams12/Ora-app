process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
  const db = getFirestore();
  const ride = await db.collection('rides').doc('da12ce9b-89e5-45d9-a83b-5565ad08e5c8').get();
  const r = ride.data()!;
  const cargo = r.cargo ?? {};
  console.log('cargo keys:', Object.keys(cargo).join(','));
  console.log('photos count:', Array.isArray(cargo.photos) ? cargo.photos.length : 'NONE');
  if (Array.isArray(cargo.photos) && cargo.photos[0]) console.log('photo0 prefix:', String(cargo.photos[0]).slice(0, 40), 'len:', String(cargo.photos[0]).length);
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
