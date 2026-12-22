process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
  const db = getFirestore();
  const rideId = 'da12ce9b-89e5-45d9-a83b-5565ad08e5c8';
  const offerId = rideId + '_fWTYqqSOBnc1zTenbu7QA0oEJ1o1_v1';
  const offer = await db.collection('rideOffers').doc(offerId).get();
  if (offer.exists) {
    const d = offer.data()!;
    console.log('OFFER status:', d.status, 'amount:', d.amountMinor, 'createdAt:', d.createdAt, 'expiresAt:', d.expiresAt);
  } else console.log('offer doc missing — checking collection');
  const ride = await db.collection('rides').doc(rideId).get();
  if (ride.exists) {
    const r = ride.data()!;
    console.log('RIDE status:', r.status, 'createdAt:', r.createdAt);
  }
  const now = new Date().toISOString();
  console.log('server now:', now);
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
