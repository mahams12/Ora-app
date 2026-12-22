import admin from 'firebase-admin';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.GOOGLE_CLOUD_PROJECT = 'oraapp-a9be5';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
async function main() {
  const uid = process.argv[2]!;
  const custom = await admin.auth().createCustomToken(uid);
  const res = await fetch(
    'http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }) });
  const j = (await res.json()) as { idToken?: string };
  console.log(j.idToken);
}
main();
