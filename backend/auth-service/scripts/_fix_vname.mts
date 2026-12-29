process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const uid = 'Rb6UwHCZX43bVLjS8YoCgmjn29PJ';
const u = (await db.collection('users').doc(uid).get()).data()!;
const name = typeof u.displayName === 'string' && u.displayName ? u.displayName : '—';
await db.collection('vendors').doc(uid + '_logistics').update({
  displayName: name, updatedAt: new Date().toISOString(),
});
console.log('displayName set to:', name);
