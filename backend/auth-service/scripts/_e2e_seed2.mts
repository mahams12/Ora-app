process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const now = new Date().toISOString();
for (let i=2;i<=16;i++) {
  const uid = `e2e-pass-${i}`;
  await db.collection('users').doc(uid).set({ uid,
    phoneNumber: `+92300${String(100000+i)}`, displayName: uid,
    role:'passenger', driverStatus:'none', isActive:true, banned:false,
    createdAt:now, updatedAt:now }, { merge:true });
}
await db.collection('users').doc('e2e-p-nocap').set({ uid:'e2e-p-nocap',
  phoneNumber:'+923001009999', displayName:'NoCap', role:'vendor',
  driverStatus:'none', operatingRole:'logistics_partner', isActive:true, banned:false,
  vendorApplications:{ cargo:{ status:'approved',
    details:{ city:'Lahore', vehicleType:'Cargo Van' } } },
  createdAt:now, updatedAt:now }, { merge:true });
console.log('seeded passengers + nocap');
