process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
await db.collection('vendors').doc('Rb6UwHCZX43bVLjS8YoCgmjn29PJ_logistics').set({
  ownerUid: 'Rb6UwHCZX43bVLjS8YoCgmjn29PJ', kind: 'logistics', name: 'Partner Trailer',
  status: 'approved', createdAt: new Date().toISOString() });
console.log('vendor doc created');
