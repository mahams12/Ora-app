import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const d = await db.collection('rentalBookings').doc('rbk-b24659e9-65f4-4070-912e-b5d8b43d3b8f').get();
  const b = d.data() as any;
  console.log('status:', b.status, '| version:', b.version);
  console.log('history:', JSON.stringify(b.statusHistory));
}
main();
