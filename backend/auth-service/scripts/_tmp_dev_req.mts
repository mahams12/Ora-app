process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
const auth = getAuth();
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
// fresh six_seater request near the device location
const uid = 'lg-pass-6s';
await db.collection('users').doc(uid).set(
  { uid, role:'passenger', driverStatus:'none', isActive:true, banned:false, homeCity:'lahore' }, {merge:true});
const t = await tok(uid);
const prev = await db.collection('rides').where('passengerId','==',uid).get();
for (const d of prev.docs) {
  if (!['CANCELLED','COMPLETED','EXPIRED'].includes(d.data().state)) {
    await api(t,'POST',`/rides/${d.id}/cancel`,{},`cl-${d.id}`);
  }
}
const est = await api(t,'POST','/pricing/estimate',
  { pickup:{lat:31.4677,lng:74.2728}, destination:{lat:31.4810,lng:74.3030},
    category:'six_seater', city:'lahore', serviceType:'ride' });
if (est.status!==200) { console.log('est fail', est.status, JSON.stringify(est.body)); process.exit(1); }
const c = await api(t,'POST','/rides',
  { pickup:{lat:31.4677,lng:74.2728}, destination:{lat:31.4810,lng:74.3030},
    category:'six_seater', city:'lahore', serviceType:'ride',
    pricingSnapshotId: est.body.data.pricingSnapshotId,
    passengerOfferMinor: est.body.data.recommendedFareMinor,
    passengerCount:5, paymentMethod:'CASH' }, `dev6s-${Date.now()}`);
console.log('create:', c.status, c.status<300 ? `rideId=${c.body.data.rideId} fare=${c.body.data.recommendedFareMinor}` : JSON.stringify(c.body).slice(0,200));
