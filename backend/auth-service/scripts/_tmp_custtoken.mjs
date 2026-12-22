process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
const { initializeApp } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
initializeApp({ projectId: 'oraapp-a9be5' });
const custom = await getAuth().createCustomToken('yep1oqCF0Yw8rPsqWU6ZCwGcy1op');
const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key', {
  method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({ token: custom, returnSecureToken: true })
});
const j = await res.json();
console.log(j.idToken);
