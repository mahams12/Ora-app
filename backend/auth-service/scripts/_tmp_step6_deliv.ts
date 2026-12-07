import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const evs = await db.collection('outboxEvents').where('aggregateType', '==', 'rental_booking').get();
  const evById = new Map(evs.docs.map((d) => [d.data().eventId, d.data()] as const));
  const inq = await db.collection('outboxEvents').where('aggregateType', '==', 'rental_inquiry').get();
  for (const d of inq.docs) evById.set(d.data().eventId, d.data());
  const dels = await db.collection('outboxDeliveries').get();
  const rows: string[] = [];
  for (const d of dels.docs) {
    const x = d.data() as any;
    const ev = evById.get(x.eventId);
    if (!ev) continue;
    const results = x.driverResults ?? x.results ?? x.recipients ?? {};
    rows.push(`${(ev as any).eventType} | ${String((ev as any).aggregateId).slice(0, 16)} | delivery:${x.status} | ${JSON.stringify(results).slice(0, 130)}`);
  }
  console.log('marketplace deliveries:', rows.length);
  for (const r of rows.slice(-10)) console.log(r);
}
main().catch((e) => { console.error(e); process.exit(1); });
