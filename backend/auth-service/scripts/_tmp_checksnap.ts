process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId: 'oraapp-a9be5' });
async function main() {
  const custom = await getAuth().createCustomToken('ZoEr9IsoreW0LXBs79OSNIIcE0ZE');
  const res = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-key',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: custom, returnSecureToken: true }) },
  );
  const tok = ((await res.json()) as { idToken: string }).idToken;
  const list = await fetch('http://127.0.0.1:8080/v1/rides/c7cc1c75-7f39-4e80-a9ae-7fe00913e171/offers', {
    headers: { Authorization: `Bearer ${tok}` },
  });
  const json = (await list.json()) as Record<string, unknown>;
  const data = (json['data'] ?? json) as Record<string, unknown>;
  const offers = (data['offers'] ?? []) as Array<Record<string, unknown>>;
  const snap = offers[0]?.['driverSnapshot'] as Record<string, unknown> | undefined;
  console.log('snapshot keys:', snap ? Object.keys(snap) : 'NO SNAPSHOT');
  console.log('displayName:', snap?.['displayName']);
  console.log('vehiclePhotoUrl:', String(snap?.['vehiclePhotoUrl']).slice(0, 60));
  console.log('profilePhotoUrl:', String(snap?.['profilePhotoUrl']).slice(0, 60));
  console.log('vehicle:', JSON.stringify(snap?.['vehicle']));
  console.log('rating:', snap?.['ratingAverage'], snap?.['ratingCount']);
  const veh = snap?.['vehicle'] as Record<string, unknown> | null;
  console.log('capacity:', veh?.['capacity']);
}
main();
