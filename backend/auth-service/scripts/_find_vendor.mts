process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const snap = await getFirestore().collection('vendors').get();
for (const d of snap.docs) console.log(d.id, JSON.stringify({ownerUid:d.data().ownerUid, type:d.data().type ?? d.data().kind}));
