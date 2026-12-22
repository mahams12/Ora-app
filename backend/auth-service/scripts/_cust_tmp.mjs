process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
const { initializeApp } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
initializeApp({ projectId: 'oraapp-a9be5' });
const auth = getAuth();
const phone = '+923001234567';
let uid;
try { uid = (await auth.getUserByPhoneNumber(phone)).uid; }
catch { uid = (await auth.createUser({ phoneNumber: phone, displayName: 'CustTest' })).uid; }
const custom = await auth.createCustomToken(uid);
const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake', {
  method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({ token: custom, returnSecureToken: true })
});
const j = await res.json();
console.log(JSON.stringify({ uid, idToken: j.idToken }));
