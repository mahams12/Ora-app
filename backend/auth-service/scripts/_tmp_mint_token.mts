process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const uid = process.argv[2];
const custom = await getAuth().createCustomToken(uid);
const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key', {
  method: 'POST', headers: {'Content-Type':'application/json'},
  body: JSON.stringify({token: custom, returnSecureToken: true}),
});
const j = await res.json() as any;
console.log(j.idToken ?? JSON.stringify(j));
