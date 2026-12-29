process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const [uid, bal] = [process.argv[2], Number(process.argv[3])];
await db.collection('walletAccounts').doc(uid).set({ balanceMinor: bal, currency: 'PKR', updatedAt: new Date().toISOString() }, { merge: true });
console.log('set', uid, '→', bal);
