process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildPricingRuleSeed } from '../src/pricing/pricing_rules_repository';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const rules: Array<[string, number, number, number, number, number]> = [
    // [category, base, perKm, perMin, min, max]
    ['move_loader', 500, 90, 8, 600, 50000],
    ['move_pickup', 800, 120, 10, 900, 80000],
    ['move_van', 1200, 160, 12, 1400, 120000],
    ['move_truck', 2000, 220, 15, 2400, 200000],
    ['go', 100, 60, 5, 120, 5000],
    ['courier', 150, 70, 5, 150, 8000],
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
