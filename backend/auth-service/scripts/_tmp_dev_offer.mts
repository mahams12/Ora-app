process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
const auth = getAuth();

const snap = await db.collection('rides')
  .where('passengerId', '==', 'NBaniTB1xOffp9uLfDYy3S6rB2qn')
  .get();
const active = snap.docs.filter(d => !['CANCELLED','COMPLETED','EXPIRED'].includes(d.data().state));
console.log('active rides:', active.map(d => `${d.id} cat=${d.data().category} state=${d.data().state} fare=${d.data().recommendedFareMinor}`));
const ride = active.find(d => d.data().category === 'van');
if (!ride) { console.log('no van ride'); process.exit(1); }
const fare = ride.data().recommendedFareMinor;

const tok = async (uid) => {
  const custom = await auth.createCustomToken(uid);
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({token:custom,returnSecureToken:true}) });
  return (await r.json()).idToken;
};
const api = async (t,m,p,b,i) => {
  const r = await fetch(`http://localhost:8080/v1${p}`, { method:m,
    headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,...(i?{'Idempotency-Key':i}:{})},
    body: b?JSON.stringify(b):undefined });
  return { status:r.status, body: await r.json().catch(()=>null) };
};

// six_seater driver counters on the van ride (pooled)
const t6 = await tok('lg-drv-6s');
const o1 = await api(t6,'POST',`/rides/${ride.id}/offers`,
  { type:'DRIVER_COUNTEROFFER', amountMinor: fare+3000, expectedRequestVersion:1, message:'Six-seater, 3 min away' },
  `dev-6s-${Date.now()}`);
console.log('6s offer:', o1.status, JSON.stringify(o1.body).slice(0,140));
// van driver accepts the passenger price
const tv = await tok('lg-drv-van');
const o2 = await api(tv,'POST',`/rides/${ride.id}/offers`,
  { type:'PASSENGER_PRICE_ACCEPTED', amountMinor: fare, expectedRequestVersion:1 },
  `dev-van-${Date.now()}`);
console.log('van offer:', o2.status, JSON.stringify(o2.body).slice(0,140));
console.log('RIDE_ID=' + ride.id);
