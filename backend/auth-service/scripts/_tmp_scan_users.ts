import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sa = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(here, '../secrets/service-account.json');
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const db = getFirestore();
  const snap = await db.collection('users').where('driverStatus', 'in', ['approved','pending','suspended']).get();
  const byStatus: Record<string, number> = {};
  const sample: any[] = [];
  for (const d of snap.docs) {
    const x = d.data();
    byStatus[x.driverStatus] = (byStatus[x.driverStatus] ?? 0) + 1;
    if (sample.length < 6) sample.push({ id: d.id, keys: Object.keys(x).filter(k => !k.startsWith('_')), displayName: x.displayName ?? null, role: x.role, ds: x.driverStatus, phone: x.phoneNumber ? 'yes' : null });
  }
  console.log(JSON.stringify({ matched: snap.size, byStatus, sample }, null, 1));
}
main().catch(e => { console.error(e); process.exit(1); });
