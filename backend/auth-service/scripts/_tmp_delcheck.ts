import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('rentalListings').where('title', '==', 'DELETE-ME test listing').get();
  console.log('DELETE-ME docs:', snap.size);
  for (const d of snap.docs) console.log(' ', d.id.slice(0, 12), '| status:', d.data().status);
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message); process.exit(1); });
