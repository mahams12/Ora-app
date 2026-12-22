process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const all=await db.collection('rideOffers').orderBy('createdAt','desc').limit(10).get();
for(const d of all.docs){const o=d.data() as any;
  let who='?'; try{who=(await auth.getUser(o.driverId)).displayName??o.driverId.slice(0,8)}catch{who=o.driverId.slice(0,8)}
  const ride=await db.collection('rides').doc(o.rideId).get();
  const r=ride.data() as any;
  console.log(o.createdAt,who,'→',o.rideId.slice(0,8),(r?.category??'?'),(r?.serviceType??'?'),'|',o.type,o.status,o.amountMinor,'minor');
}
