process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
  const db = getFirestore();
  const uid = 'fWTYqqSOBnc1zTenbu7QA0oEJ1o1';
  const snap = await db.collection('walletAccounts').doc(uid).get();
  console.log('wallet:', JSON.stringify(snap.exists ? snap.data() : 'NO WALLET DOC'));
  const entries = await db.collection('walletEntries').where('uid', '==', uid).limit(5).get().catch(() => null);
  if (entries) entries.forEach((d) => console.log('entry:', JSON.stringify(d.data()).slice(0, 200)));
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
