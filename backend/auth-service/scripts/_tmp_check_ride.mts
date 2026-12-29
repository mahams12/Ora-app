import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
initializeApp({projectId:'ora-app-d8112'});
const db=getFirestore();
const s=await db.collection('rides').orderBy('createdAt','desc').limit(3).get();
for(const d of s.docs){const r=d.data();console.log(d.id,'|',r.state,'| womenOnly:',r.womenOnly,'| cat:',r.category,'| fare:',r.recommendedFareMinor,'| offer:',r.passengerOfferMinor,'| pax:',r.passengerId);}
