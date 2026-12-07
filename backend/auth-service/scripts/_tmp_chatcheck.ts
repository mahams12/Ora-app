import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('marketplaceInquiries').limit(10).get();
  for (const d of snap.docs) {
    const data = d.data();
    const sub = await db.collection('marketplaceInquiries').doc(d.id).collection('messages').orderBy('sentAt', 'asc').get().catch(() => null);
    console.log(d.id.slice(0, 16), '| listing:', (data.listingId ?? '').slice(0, 14), '| submsgs:', sub ? sub.size : '?');
    if (sub) {
      for (const m of sub.docs.slice(-3)) {
        const md = m.data();
        console.log('   -', JSON.stringify(md.body ?? '').slice(0, 60), '| sender:', (md.senderUid ?? '').slice(0, 8), '| at:', md.sentAt ?? '');
      }
    }
  }
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message ?? e); process.exit(1); });
