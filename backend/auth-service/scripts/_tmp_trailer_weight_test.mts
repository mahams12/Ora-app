process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const API='http://localhost:8080/v1';
const now=new Date().toISOString();

async function ensureUser(uid:string){
  try{ await auth.getUser(uid); }catch{ await auth.createUser({uid}); }
  await db.collection('users').doc(uid).set({uid,displayName:`Wt ${uid.slice(-4)}`,isActive:true,banned:false,role:'passenger',driverStatus:'none',createdAt:now,updatedAt:now},{merge:true});
}
async function token(uid:string){
  const c=await auth.createCustomToken(uid);
  const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});
  return (await r.json() as any).idToken;
}
const PICKUP={lat:31.47,lng:74.27,address:'Izmir Town, Lahore'};
const DEST={lat:31.53,lng:74.35,address:'Paragon City, Lahore'};
const cargo=(w:number)=>({shipmentType:'intracity',cargoType:'furniture',weightKg:w,packageCount:1,dimensionsCm:{lengthCm:100,widthCm:60,heightCm:80},description:`Weight boundary test ${w}kg`,senderName:'Sender',senderPhone:'+923001111111',receiverName:'Receiver',receiverPhone:'+923009999999',deliveryTime:{preference:'within_12h'},photos:[]});
const idem=(s:string)=>`wt-${Date.now()}-${Math.random().toString(36).slice(2,8)}-${s}`;
async function api(tok:string,path:string,body?:any,key?:string){
  const r=await fetch(`${API}${path}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:`Bearer ${tok}`,...(key?{'Idempotency-Key':key}:{})},body:body?JSON.stringify(body):undefined});
  let j:any=null;try{j=await r.json()}catch{}
  return {status:r.status,body:j};
}

for(const [tag,w] of [['A',25000],['B',24000]] as const){
  const uid=`wt-pass-${tag.toLowerCase()}`;
  await ensureUser(uid);
  const tok=await token(uid);
  const e=await api(tok,'/pricing/estimate',{pickup:PICKUP,destination:DEST,category:'trailers',city:'lahore',serviceType:'move'},idem(`est-${tag}`));
  console.log(`[${tag}] estimate`,e.status,e.body?.data?.recommendedFareMinor,e.body?.error?.code??'');
  if(e.status!==200) continue;
  const r=await api(tok,'/rides',{serviceType:'move',category:'trailers',city:'lahore',pickup:PICKUP,destination:DEST,cargo:cargo(w),passengerOfferMinor:e.body.data.recommendedFareMinor,pricingSnapshotId:e.body.data.pricingSnapshotId,paymentMethod:'CASH'},idem(`ride-${tag}`));
  const rid=r.body?.data?.rideId??r.body?.data?.ride?.rideId;
  console.log(`[${tag}] create ${w}kg`,r.status,rid??JSON.stringify(r.body?.error??r.body));
}
console.log('done');
