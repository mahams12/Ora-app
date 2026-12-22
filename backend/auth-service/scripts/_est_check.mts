process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ projectId:'oraapp-a9be5' });
const auth = getAuth();
const custom = await auth.createCustomToken('e2e-passenger');
const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:custom,returnSecureToken:true})});
const j = await r.json() as any;
for (const cat of ['bikes','three_wheeler','pickups','vans','trucks','trailers']) {
  const res = await fetch('http://localhost:8080/v1/pricing/estimate',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${j.idToken}`},body:JSON.stringify({pickup:{lat:31.47,lng:74.27},destination:{lat:31.53,lng:74.35},category:cat,city:'lahore',serviceType:'move'})});
  const b = await res.json() as any;
  console.log(cat, res.status, b?.data?.category ?? b?.error?.code);
}
