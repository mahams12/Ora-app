import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sa = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(here, '../secrets/service-account.json');
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const db = getFirestore();
  const ops = await db.collection('adminOperators').get();
  for (const d of ops.docs) console.log(d.id, d.data().role, d.data().status,
    (d.data().permissions ?? []).filter((p: string) => p.startsWith('vendors') || p === 'admin.access').join(','));
  console.log('total', ops.size);
}
main().catch((e) => { console.error(e); process.exit(1); });
