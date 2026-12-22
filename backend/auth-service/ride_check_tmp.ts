process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_DATABASE_EMULATOR_HOST='127.0.0.1:9000';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main(){
  initializeApp({ projectId:'oraapp-a9be5' });
  const db=getFirestore();
  const r=await db.collection('rides').doc('478f8260-a447-4c9a-9f51-8051dc812b20').get();
  const d=r.data() as any;
  console.log('ride:', JSON.stringify({state:d?.state, serviceType:d?.serviceType, category:d?.category, city:d?.city, pickup:d?.pickup, destination:d?.destination},null,1));
  // partner availability docs
  for (const col of ['driverAvailability','vendorAvailability','availability']) {
    const s=await db.collection(col).get().catch(()=>null);
    if (s && !s.empty) { console.log(col, s.docs.map(x=>x.id)); }
  }
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
