process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth();
const API='http://localhost:8080/v1';
async function tok(uid:string){const c=await auth.createCustomToken(uid);const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});return (await r.json() as any).idToken;}
const trailer=await auth.getUserByPhoneNumber('+923001110106');
const tTok=await tok(trailer.uid);
const RIDE_24T='44ea0267-5bb2-4b70-a56f-eb71eba5b0ba';
const RIDE_25T='de5bc680-7051-46e7-ae95-8f6b6c4be573';
const idem=(s:string)=>`lw-${Date.now()}-${Math.random().toString(36).slice(2,8)}-${s}`;
async function api(t:string,m:string,p:string,b?:any,k?:string){const r=await fetch(`${API}${p}`,{method:m,headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,...(k?{'Idempotency-Key':k}:{})},body:b?JSON.stringify(b):undefined});let j:any=null;try{j=await r.json()}catch{};return{status:r.status,body:j};}
// 1. Offer on 24t ride
const o1=await api(tTok,'POST',`/rides/${RIDE_24T}/offers`,{type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:1},idem('o1'));
console.log('offer 24t:',o1.status,o1.body?.data?.offerId??JSON.stringify(o1.body?.error??o1.body));
const offer1=o1.body?.data?.offerId;
if(!offer1) process.exit(1);
// 2. Passenger wt-pass-a selects → DRIVER_ASSIGNED (24000kg active)
const pTok=await tok('wt-pass-b'); // 24t ride was created by wt-pass-b? check: A=25000 by wt-pass-a, B=24000 by wt-pass-b
const rideDoc=await api(tTok,'GET',`/rides/${RIDE_24T}`);
const passengerId=rideDoc.body?.data?.passengerId??rideDoc.body?.data?.ride?.passengerId;
console.log('24t passenger:',passengerId);
const pTok2=await tok(passengerId);
const s1=await api(pTok2,'POST',`/rides/${RIDE_24T}/offers/${offer1}/select`,{expectedVersion:rideDoc.body?.data?.version??2},idem('s1'));
console.log('select 24t:',s1.status,s1.body?.data?.state??JSON.stringify(s1.body?.error??s1.body));
// 3. Now offer on 25t ride — 24000 active + 25000 new = 49000 > 25000 → expect CAPACITY_EXCEEDED weight msg
const o2=await api(tTok,'POST',`/rides/${RIDE_25T}/offers`,{type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:1},idem('o2'));
console.log('offer 25t (should fail weight):',o2.status,JSON.stringify(o2.body?.error??o2.body?.data??o2.body));
