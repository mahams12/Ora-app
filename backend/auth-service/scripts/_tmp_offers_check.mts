process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const db=getFirestore();
for(const rid of ['44ea0267-5bb2-4b70-a56f-eb71eba5b0ba','de5bc680-7051-46e7-ae95-8f6b6c4be573','793aaaee-c29d-4d64-9726-fc1011624920','781509da']){
  const snap=await db.collection('rideOffers').where('rideId','==',rid).get();
  console.log(rid.slice(0,8), snap.docs.map(d=>{const o=d.data() as any;return `${o.driverId?.slice(0,6)}:${o.status}:${o.amountMinor}`;}).join(' | ')||'none');
}
// also prefix-match the short id
const all=await db.collection('rideOffers').get();
console.log('total offers:',all.size);
for(const d of all.docs){const o=d.data() as any;if(String(o.rideId).startsWith('781509da')||String(o.rideId).startsWith('de5bc680'))console.log('match',d.id,o.status);}
