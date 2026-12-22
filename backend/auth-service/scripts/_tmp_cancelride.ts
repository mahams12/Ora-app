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
  const r = await fetch('http://127.0.0.1:8080/v1/rides/c7cc1c75-7f39-4e80-a9ae-7fe00913e171/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': `cancel-${Date.now()}` },
    body: JSON.stringify({ reason: 'verification reset' }),
  });
  console.log('cancel', r.status);
}
main();
