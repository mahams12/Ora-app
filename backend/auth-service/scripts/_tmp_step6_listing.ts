import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const d = await db.collection('rentalListings').doc('n2NEKQkCnyFGwWRwzcdY').get();
  const l = d.data() as any;
  console.log('top-level keys:', Object.keys(l).join(', '));
  console.log('maxGuests:', l.maxGuests, '| details:', JSON.stringify(l.details ?? l.specs ?? {}).slice(0, 300));
}
main();
