process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const db = getFirestore();
const now = new Date().toISOString();
for (const uid of ['e2e-p-bike','e2e-p-3w','e2e-p-pickup','e2e-p-van','e2e-p-truck','e2e-p-trailer','e2e-p-spec','e2e-p-freight','e2e-p-nocap','e2e-driver']) {
  await db.collection('walletAccounts').doc(uid).set({ userId:uid,
    balanceMinor: 10_000_000, currency:'PKR', points: 100000,
    createdAt:now, updatedAt:now, version:1 }, { merge:true });
}
console.log('wallets seeded');
