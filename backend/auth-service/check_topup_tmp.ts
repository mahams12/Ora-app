process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
  const db = getFirestore();
  const uid = 'fWTYqqSOBnc1zTenbu7QA0oEJ1o1';
  const snap = await db.collection('walletTopups').where('userId', '==', uid).get();
  if (snap.empty) {
    const alt = await db.collection('walletTopups').where('uid', '==', uid).get();
    if (alt.empty) { console.log('NO TOPUPS FOUND'); return; }
    alt.forEach((d) => console.log(d.id, JSON.stringify(d.data()).slice(0, 300)));
    return;
  }
  snap.forEach((d) => console.log(d.id, JSON.stringify(d.data()).slice(0, 300)));
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
