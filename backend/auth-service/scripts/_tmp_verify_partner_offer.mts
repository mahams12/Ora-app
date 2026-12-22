process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
// trailer partner has 1 active job (200kg pickups). Offer on the 24t trailers ride — should now PASS the single-active gate.
const u=await auth.getUserByPhoneNumber('+923001110106');
const c=await auth.createCustomToken(u.uid);
const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});
const t=(await r.json() as any).idToken;
const res=await fetch('http://localhost:8080/v1/rides/44ea0267-5bb2-4b70-a56f-eb71eba5b0ba/offers',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,'Idempotency-Key':`verify-${Date.now()}`},body:JSON.stringify({type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:1})});
console.log(res.status, JSON.stringify(await res.json()));
