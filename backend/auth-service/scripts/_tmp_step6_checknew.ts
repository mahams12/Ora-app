import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('rentalBookings').where('listingId', '==', 'eIQhM3KAIH8HIgYfRCDi').get();
  for (const d of snap.docs) {
    const b = d.data() as any;
    console.log(d.id, '|', b.status, '|', b.checkIn, '->', b.checkOut, '| guests', b.guests, '| total', (b.priceSnapshot?.totalMinor ?? 0) / 100, '| guestUid', b.guestUid?.slice(0, 10), '| created', b.createdAt);
  }
}
main();
