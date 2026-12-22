import admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.GOOGLE_CLOUD_PROJECT = 'oraapp-a9be5';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
import { createInquiry } from '../src/marketplace/rental_inquiry_service';

async function main() {
  const db = admin.firestore() as any;
  const listing = await db.collection('rentalListings').get();
  console.log('listings:', listing.docs.map((d: any) => d.id));
  const latest = listing.docs[listing.docs.length - 1].id;
  try {
    const r = await createInquiry(db, 'repro-guest', { listingId: latest, body: 'hello?' }, 'corr-1');
    console.log('OK', r.thread.threadId);
  } catch (e) {
    console.error('THREW:', e);
  }
}
main();
