import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('vendors').doc('NzRb9HVsGVMY3wggyuCMpgd6auT2_rental').get();
  console.log('publicPhoneConsent:', snap.data()?.publicPhoneConsent);
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message); process.exit(1); });
