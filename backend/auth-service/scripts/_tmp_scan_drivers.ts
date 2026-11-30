import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sa = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(here, '../secrets/service-account.json');
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const db = getFirestore();
  const snap = await db.collection('drivers').get();
  let named = 0, withStatus = 0, withSubmitted = 0;
  const sample: any[] = [];
  for (const d of snap.docs) {
    const x = d.data();
    if (x.fullName) { named++; if (sample.length < 6) sample.push({ id: d.id, fullName: x.fullName, submitted: x.onboardingSubmittedAt, city: x.homeCity, vehicle: x.vehicle }); }
    if (x.driverStatus) withStatus++;
    if (x.onboardingSubmittedAt) withSubmitted++;
  }
  console.log(JSON.stringify({ total: snap.size, named, withStatus, withSubmitted, sample }, null, 1));
}
main().catch(e => { console.error(e); process.exit(1); });
