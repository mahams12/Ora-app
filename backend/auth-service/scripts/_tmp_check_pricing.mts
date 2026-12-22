process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const db = getFirestore();
const rules = await db.collection('pricingRules').get();
console.log(`pricingRules docs: ${rules.size}`);
for (const d of rules.docs) {
  const j = d.data() as any;
  console.log(`${d.id} | cat=${j.category} base=${j.baseFare} /km=${j.ratePerKm} /min=${j.ratePerMin} x${j.categoryMultiplier} min=${j.minFare} max=${j.maxFare} active=${j.active}`);
}
const snaps = await db.collection('pricingSnapshots').limit(3).get();
console.log(`pricingSnapshots sample: ${snaps.size}`);
