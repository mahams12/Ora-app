process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const API='http://localhost:8080/v1';
async function tok(uid:string){const c=await auth.createCustomToken(uid);const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});return (await r.json() as any).idToken;}
const RIDE='793aaaee-c29d-4d64-9726-fc1011624920';
const snap=await db.collection('rideOffers').where('rideId','==',RIDE).where('status','==','PENDING').get();
const offer=snap.docs[0]?.data() as any;
console.log('offer:',offer?.offerId,offer?.type,offer?.amountMinor,offer?.status);
const t=await tok('wt-pass-e');
const rideRes=await fetch(`${API}/rides/${RIDE}`,{headers:{Authorization:`Bearer ${t}`}});
const rideBody=await rideRes.json() as any;
console.log('ride version:',rideBody?.data?.version,'state:',rideBody?.data?.state);
const res=await fetch(`${API}/rides/${RIDE}/offers/${offer.offerId}/select`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,'Idempotency-Key':`acc5t-${Date.now()}`},body:JSON.stringify({expectedVersion:rideBody.data.version})});
console.log('select:',res.status,JSON.stringify(await res.json()));
// post-state
const after=await db.collection('rides').doc(RIDE).get();
const a=after.data() as any;
console.log('ride now:',a.state,'assigned:',a.assignedDriverId??'none');
const osnap=await db.collection('rideOffers').where('rideId','==',RIDE).get();
console.log('offers:',osnap.docs.map(d=>{const o=d.data() as any;return `${o.type}:${o.status}`}).join(', '));
