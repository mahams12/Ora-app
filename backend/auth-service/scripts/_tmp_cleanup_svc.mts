import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
const db = getFirestore(initializeApp({ projectId: 'ora-app-d8112' }));

// Listings under removed categories
const ls = await db.collection('serviceListings').get();
for (const d of ls.docs) {
  if (['events', 'rent_a_car'].includes(d.data().categoryId)) {
    await d.ref.delete();
    console.log('deleted listing', d.id, d.data().title);
  }
}
// Inquiry threads on those listings
const inq = await db.collection('serviceInquiries').get();
for (const d of inq.docs) await d.ref.delete();
console.log('deleted', inq.size, 'inquiry threads');
// Vendor docs: restore approvals to real categories (event-car subs live under daily_life/automobile)
for (const vid of ['svc-vendor-events-1_service', 'HucKkEkPjLQl8zHcoPzit0V5I7Ah_service']) {
  await db.doc(`vendors/${vid}`).set({ approvedCategories: ['automobile', 'daily_life'] }, { merge: true });
  console.log('vendor', vid, '-> automobile + daily_life');
}
