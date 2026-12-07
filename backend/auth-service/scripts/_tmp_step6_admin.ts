import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('adminOperators').get();
  for (const d of snap.docs) console.log(d.id, '|', d.data().role, '|', d.data().email, '| status:', d.data().status ?? 'active?');
}
main();
