process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const API='http://localhost:8080/v1';
const now=new Date().toISOString();
async function ensurePassenger(uid:string){try{await auth.getUser(uid)}catch{await auth.createUser({uid})}await db.collection('users').doc(uid).set({uid,displayName:uid,isActive:true,banned:false,role:'passenger',driverStatus:'none',createdAt:now,updatedAt:now},{merge:true});}
async function tok(uid:string){const c=await auth.createCustomToken(uid);const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});return (await r.json() as any).idToken;}
const PICKUP={lat:31.47,lng:74.27,address:'Izmir Town, Lahore'};
const DEST={lat:31.53,lng:74.35,address:'Paragon City, Lahore'};
const cargo=(w:number,d:string)=>({shipmentType:'intracity',cargoType:'furniture',weightKg:w,packageCount:1,dimensionsCm:{lengthCm:100,widthCm:60,heightCm:80},description:d,senderName:'S',senderPhone:'+923001111111',receiverName:'R',receiverPhone:'+923009999999',deliveryTime:{preference:'within_12h'},photos:[]});
const idem=(s:string)=>`lw2-${Date.now()}-${Math.random().toString(36).slice(2,8)}-${s}`;
async function api(t:string,m:string,p:string,b?:any,k?:string){const r=await fetch(`${API}${p}`,{method:m,headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,...(k?{'Idempotency-Key':k}:{})},body:b?JSON.stringify(b):undefined});let j:any=null;try{j=await r.json()}catch{};return{status:r.status,body:j};}

// truck partner active check
const truck=await auth.getUserByPhoneNumber('+923001110105');
const tSnap=await db.collection('rides').where('assignedDriverId','==',truck.uid).where('state','in',['DRIVER_ASSIGNED','DRIVER_EN_ROUTE','DRIVER_ARRIVED','RIDE_STARTED','DELIVERY_FAILED','RETURNING']).get();
console.log('truck active jobs:',tSnap.size);
if(tSnap.size>0) process.exit(1);

// create two trucks requests: 6000kg (d) and 5000kg (e)
const rides:Record<string,string>={};
for(const [tag,uid,w] of [['d','wt-pass-d',6000],['e','wt-pass-e',5000]] as const){
  await ensurePassenger(uid);
  const t=await tok(uid);
  const e=await api(t,'POST','/pricing/estimate',{pickup:PICKUP,destination:DEST,category:'trucks',city:'lahore',serviceType:'move'},idem(`est-${tag}`));
  const r=await api(t,'POST','/rides',{serviceType:'move',category:'trucks',city:'lahore',pickup:PICKUP,destination:DEST,cargo:cargo(w,`live weight ${w}`),passengerOfferMinor:e.body.data.recommendedFareMinor,pricingSnapshotId:e.body.data.pricingSnapshotId,paymentMethod:'CASH'},idem(`ride-${tag}`));
  rides[tag]=r.body?.data?.rideId; console.log(`ride ${tag} ${w}kg:`,r.status,rides[tag]??JSON.stringify(r.body?.error));
}
const tTok=await tok(truck.uid);
// offer + select on 6000kg
const o1=await api(tTok,'POST',`/rides/${rides.d}/offers`,{type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:1},idem('o-d'));
console.log('offer 6t:',o1.status,o1.body?.data?.offerId??JSON.stringify(o1.body?.error));
const dTok=await tok('wt-pass-d');
const rd=await api(dTok,'GET',`/rides/${rides.d}`);
const s1=await api(dTok,'POST',`/rides/${rides.d}/offers/${o1.body.data.offerId}/select`,{expectedVersion:rd.body?.data?.version},idem('s-d'));
console.log('select 6t:',s1.status,s1.body?.data?.state??JSON.stringify(s1.body?.error));
// offer on 5000kg — expect weight rejection (6000+5000=11000 > 10000)
const o2=await api(tTok,'POST',`/rides/${rides.e}/offers`,{type:'DRIVER_COUNTEROFFER',amountMinor:459000,expectedRequestVersion:1},idem('o-e'));
console.log('offer 5t (expect CAPACITY_EXCEEDED weight):',o2.status,JSON.stringify(o2.body?.error??o2.body?.data??o2.body));
