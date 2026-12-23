import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
initializeApp({ projectId: 'ora-app-d8112' });

const uid = process.argv[2] || 'MCZwHZEBqFDLFAUgEiFX9aKHCeqt';
const custom = await getAuth().createCustomToken(uid);
const r = await fetch(
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  },
);
const j = (await r.json()) as { idToken?: string };
if (!j.idToken) throw new Error(`mint failed: ${JSON.stringify(j)}`);
console.log(j.idToken);
