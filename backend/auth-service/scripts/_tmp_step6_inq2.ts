import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('marketplaceInquiries').get();
  for (const d of snap.docs) {
    const t = d.data() as any;
    console.log(d.id, '| listing:', t.listingId, '| guest:', t.guestUid?.slice(0, 8), '| owner:', t.ownerUid?.slice(0, 8), '| status:', t.status, '| lastMsg:', String(t.lastMessagePreview ?? '').slice(0, 50));
  }
}
main();
