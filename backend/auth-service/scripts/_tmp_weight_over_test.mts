process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const API='http://localhost:8080/v1';
const uid='wt-pass-c';
try{await auth.getUser(uid)}catch{await auth.createUser({uid})}
await db.collection('users').doc(uid).set({uid,displayName:'Wt C',isActive:true,banned:false,role:'passenger',driverStatus:'none',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()},{merge:true});
const c=await auth.createCustomToken(uid);
const tr=await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})})).json() as any;
const t=tr.idToken;
const PICKUP={lat:31.47,lng:74.27,address:'Izmir Town, Lahore'};
const DEST={lat:31.53,lng:74.35,address:'Paragon City, Lahore'};
const idem=(s:string)=>`wt-${Date.now()}-${Math.random().toString(36).slice(2,8)}-${s}`;
async function api(path:string,body:any,key:string){const r=await fetch(`${API}${path}`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`,'Idempotency-Key':key},body:JSON.stringify(body)});let j:any=null;try{j=await r.json()}catch{};return{status:r.status,body:j};}
const e=await api('/pricing/estimate',{pickup:PICKUP,destination:DEST,category:'trailers',city:'lahore',serviceType:'move'},idem('est-c'));
console.log('estimate',e.status);
const cargo={shipmentType:'intracity',cargoType:'furniture',weightKg:26000,packageCount:1,dimensionsCm:{lengthCm:100,widthCm:60,heightCm:80},description:'Over-capacity test 26000kg',senderName:'S',senderPhone:'+923001111111',receiverName:'R',receiverPhone:'+923009999999',deliveryTime:{preference:'within_12h'},photos:[]};
const r=await api('/rides',{serviceType:'move',category:'trailers',city:'lahore',pickup:PICKUP,destination:DEST,cargo,passengerOfferMinor:e.body.data.recommendedFareMinor,pricingSnapshotId:e.body.data.pricingSnapshotId,paymentMethod:'CASH'},idem('ride-c'));
console.log('create 26000kg',r.status,r.body?.data?.rideId??JSON.stringify(r.body?.error??r.body));
