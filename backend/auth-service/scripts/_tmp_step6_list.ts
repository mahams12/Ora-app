import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('/Users/jazimsaeed/Ora-app/backend/auth-service/secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('rentalListings').get();
  for (const d of snap.docs) {
    const l = d.data() as any;
    console.log(d.id, '|', l.status, '|', l.title, '|', l.vendorId, '| owner:', l.ownerUid, '|', l.priceUnit, (l.priceMinor ?? 0) / 100, '| guests', l.maxGuests);
  }
  const users = await db.collection('users').limit(8).get();
  for (const u of users.docs) console.log('USER', u.id, u.data().displayName, u.data().role);
}
main().catch((e) => { console.error(e); process.exit(1); });
