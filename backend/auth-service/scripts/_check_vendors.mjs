import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
initializeApp({projectId: process.env.GOOGLE_CLOUD_PROJECT || 'ora-super-app'});
const db=getFirestore();
const snap=await db.collection('vendors').limit(5).get();
snap.docs.forEach(d=>{const v=d.data();console.log(d.id,'|',v.kind,'|',v.status,'| keys:',Object.keys(v).join(','));if(v.details)console.log('   details:',JSON.stringify(v.details).slice(0,300));});
