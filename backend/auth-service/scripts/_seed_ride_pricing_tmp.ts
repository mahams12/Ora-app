process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildPricingRuleSeed } from '../src/pricing/pricing_rules_repository';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  // [category, base, perKm, perMin, min, max] — rupees
  const rules: Array<[string, number, number, number, number, number]> = [
    ['zip',       80,  45, 4,  100, 4000],
    ['trio',      120, 60, 5,  150, 6000],
    ['easy',      150, 70, 6,  180, 8000],
    ['breeze',    200, 85, 7,  250, 10000],
    ['executive', 300, 110, 9, 400, 15000],
    ['premium',   450, 150, 12, 600, 25000],
  ];
  for (const [cat, base, km, min, lo, hi] of rules) {
    const seed = buildPricingRuleSeed({
      city: 'lahore', category: cat, version: 'local-e2e-1',
      baseFare: base, ratePerKm: km, ratePerMin: min, minFare: lo, maxFare: hi,
    });
    await db.collection('pricingRules').doc(`lahore_${cat}`).set(seed);
    console.log('seeded', `lahore_${cat}`);
  }
}
main();
