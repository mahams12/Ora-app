import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const del = await db.collection('outboxDeliveries').where('subscriber','==','fcm_marketplace').limit(15).get();
  console.log('marketplace deliveries:', del.size);
  for (const d of del.docs) {
    const x = d.data() as any;
    const recips = Object.keys(x.driverResults ?? x.recipientResults ?? {});
    const st = recips.map(r => `${r.slice(0,10)}:${(x.driverResults ?? x.recipientResults)[r].status}`).join(' ');
    console.log(x.deliveryId.slice(0,10), x.status, '→', st);
  }
}
main();
