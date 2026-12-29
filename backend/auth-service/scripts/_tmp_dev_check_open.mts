process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
const auth = getAuth();
const ride = await db.collection('rides').doc('eae07f1f-5466-4422-a940-f6f78e16c490').get();
console.log('six_seater ride:', JSON.stringify({ state: ride.data()?.state, cat: ride.data()?.category, expiresAt: ride.data()?.expiresAt, driver: ride.data()?.assignedDriverId }));
const drv = await db.collection('drivers').doc('ewB1PCEFkn1qX5cmGf17X6br9Svs').get();
console.log('driver doc:', JSON.stringify(drv.data()));
const u = await db.collection('users').doc('ewB1PCEFkn1qX5cmGf17X6br9Svs').get();
console.log('user role/status:', u.data()?.role, u.data()?.driverStatus, u.data()?.operatingRole);
const custom = await auth.createCustomToken('ewB1PCEFkn1qX5cmGf17X6br9Svs');
const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
  { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({token:custom,returnSecureToken:true}) });
const tok = (await r.json()).idToken;
const res = await fetch('http://localhost:8080/v1/rides/open?serviceType=ride&limit=50',
  { headers: { Authorization: `Bearer ${tok}` } });
const j = await res.json();
console.log('open:', res.status, JSON.stringify(j.data?.rides?.map((x:any)=>`${x.rideId.slice(0,8)} ${x.category}`)));
