import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const db = getFirestore();
  const snap = await db.collection('adminAuditLogs').where('targetType','==','rental_booking').limit(5).get();
  for (const d of snap.docs) { const a = d.data() as any; console.log(a.action, a.targetId?.slice(0,24), a.actorUid?.slice(0,12), a.at); }
  const out = await db.collection('outboxEvents').where('aggregateType','==','rental_booking').limit(10).get();
  console.log('--- outbox ---');
  for (const d of out.docs) { const e = d.data() as any; console.log(e.eventType, e.aggregateId?.slice(0,24), 'status:', e.status); }
}
main();
