process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const db=getFirestore();
const snap=await db.collection('rides').orderBy('createdAt','desc').limit(15).get();
for(const d of snap.docs){const r=d.data() as any;
  const offers=await db.collection('offers').where('rideId','==',d.id).get();
  const pend=offers.docs.filter(o=>(o.data() as any).status==='PENDING').length;
  console.log(d.id.slice(0,8),(r.passengerId??'').slice(0,8),r.state,r.serviceType,r.category,'w='+(r.cargo?.weightKg??'-'),`offers:${offers.size}/pend:${pend}`,r.createdAt);
}
