import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  try {
    const snap = await db.collection('rentalBookings')
      .where('vendorId', '==', 'NzRb9HVsGVMY3wggyuCMpgd6auT2_rental')
      .where('status', '==', 'requested')
      .orderBy('createdAt', 'desc').limit(10).get();
    console.log('docs', snap.size);
  } catch (e: any) { console.log('ERR:', e.message); }
}
main();
