process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth(); const db=getFirestore();
const u=await auth.getUserByPhoneNumber('+923001110106');
const snap=await db.collection('rides').where('assignedDriverId','==',u.uid).get();
for(const d of snap.docs){const r=d.data() as any;console.log(d.id.slice(0,8),r.state,r.serviceType,r.category,r.cargo?.weightKg+'kg',r.agreedFareMinor);}
