import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';

async function main() {
  initializeApp({ projectId: 'ora-app-d8112' });
  const db = getFirestore();
  for (const col of ['marketplaceInquiries', 'serviceInquiries']) {
    const s = await db.collection(col).limit(10).get();
    console.log(col, s.size);
    for (const d of s.docs) {
      const v = d.data();
      console.log(' ', d.id, 'guest=' + v.guestUid, 'owner=' + v.ownerUid, 'title=' + v.listingTitle);
    }
  }
  const listings = await db.collection('rentalListings').limit(5).get();
  console.log('rentalListings', listings.size);
  for (const d of listings.docs) {
    const v = d.data();
    console.log(' ', d.id, 'vendor=' + v.vendorUid, 'title=' + v.title, 'status=' + v.status);
  }
}
main();
