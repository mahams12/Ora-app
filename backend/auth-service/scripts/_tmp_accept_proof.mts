process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const API='http://localhost:8080/v1';
async function tok(uid:string){const c=await auth.createCustomToken(uid);const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});return (await r.json() as any).idToken;}
const idem=(s:string)=>`ap-${Date.now()}-${Math.random().toString(36).slice(2,8)}-${s}`;
async function api(t:string,m:string,p:string,b?:any,k?:string){const r=await fetch(`${API}${p}`,{method:m,headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,...(k?{'Idempotency-Key':k}:{})},body:b?JSON.stringify(b):undefined});let j:any=null;try{j=await r.json()}catch{};return{status:r.status,body:j};}
const trailer=await auth.getUserByPhoneNumber('+923001110106');
const tTok=await tok(trailer.uid);

// 1. Why is de5bc680 (25t) stuck SEARCHING? Try an offer as trailer partner.
const R25='de5bc680-7051-46e7-ae95-8f6b6c4be573';
const ride25=await api(tTok,'GET',`/rides/${R25}`);
const o25=await api(tTok,'POST',`/rides/${R25}/offers`,{type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:ride25.body?.data?.requestVersion??1},idem('o25'));
console.log('offer on 25t ride:',o25.status,JSON.stringify(o25.body?.error??'OK'));

// 2. Accept offer on 44ea0267 (24t) as its passenger wt-pass-b
const R24='44ea0267-5bb2-4b70-a56f-eb71eba5b0ba';
const snap=await db.collection('rideOffers').where('rideId','==',R24).where('status','==','PENDING').get();
const offer24=snap.docs[0]?.data() as any;
const p24=await tok(offer24? 'wt-pass-b':'x');
const r24=await api(p24,'GET',`/rides/${R24}`);
const s24=await api(p24,'POST',`/rides/${R24}/offers/${offer24.offerId}/select`,{expectedVersion:r24.body?.data?.version},idem('s24'));
console.log('accept 24t:',s24.status,s24.body?.data?.state??JSON.stringify(s24.body?.error??s24.body));

// 3. Try accepting offer on 793aaaee (5t trucks) as wt-pass-e — partner would hit 29000kg > 25000
const R5='793aaaee-c29d-4d64-9726-fc1011624920';
const snap5=await db.collection('rideOffers').where('rideId','==',R5).where('status','==','PENDING').get();
const offer5=snap5.docs[0]?.data() as any;
const p5=await tok('wt-pass-e');
const r5=await api(p5,'GET',`/rides/${R5}`);
const s5=await api(p5,'POST',`/rides/${R5}/offers/${offer5.offerId}/select`,{expectedVersion:r5.body?.data?.version},idem('s5'));
console.log('accept 5t trucks:',s5.status,s5.body?.data?.state??JSON.stringify(s5.body?.error??s5.body));
