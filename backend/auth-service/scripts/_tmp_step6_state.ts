import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('rentalBookings').get();
  for (const d of snap.docs) {
    const b = d.data() as any;
    console.log(d.id, '|', b.status, '| guest:', b.guestUid, '| vendor:', b.vendorId, '| listing:', b.listingId, '| v', b.version, '|', b.checkIn, '->', b.checkOut, '| guests', b.guestCount, '| total', (b.totalMinor ?? 0) / 100);
  }
  const inq = await db.collection('marketplaceInquiries').get();
  console.log('--- inquiries ---');
  for (const d of inq.docs) {
    const i = d.data() as any;
    console.log(d.id, '|', i.status, '| listing:', i.listingId, '| customer:', i.customerUid, '| vendor:', i.vendorId);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
