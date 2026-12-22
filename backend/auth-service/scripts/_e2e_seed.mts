// E2E seed: passenger + one approved cargo partner per vehicle class +
// a driver, plus lahore pricing rules for move_* classes and 'zip'.
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildPricingRuleSeed } from '../src/pricing/pricing_rules_repository';

initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const now = new Date().toISOString();

const partners: Array<[string, string, number]> = [
  ['e2e-p-bike',   'Bicycle',      100],
  ['e2e-p-3w',     'Loader Rickshaw', 500],
  ['e2e-p-pickup', 'Shehzore',     1500],
  ['e2e-p-van',    'Cargo Van',    3000],
  ['e2e-p-truck',  'Truck / Lorry',10000],
  ['e2e-p-trailer','Container Truck',25000],
  ['e2e-p-spec',   'Forklift',     8000],
  ['e2e-p-freight','Cargo Ship',   100000],
];

async function seedUser(uid: string, data: Record<string, unknown>) {
  await db.collection('users').doc(uid).set({
    uid, phoneNumber: `+92300${uid.slice(-6).padStart(6,'0')}`,
    displayName: uid, isActive: true, banned: false,
    createdAt: now, updatedAt: now, ...data,
  }, { merge: true });
}

await seedUser('e2e-passenger', { role: 'passenger', driverStatus: 'none' });
for (const [uid, vehicleType, capacityKg] of partners) {
  await seedUser(uid, {
    role: 'vendor', driverStatus: 'none', operatingRole: 'logistics_partner',
    vendorApplications: { cargo: { status: 'approved',
      details: { city: 'Lahore', vehicleType, capacityKg,
        loadCapacity: `${capacityKg} kg` } } },
  });
}
await seedUser('e2e-driver', { role: 'driver', driverStatus: 'approved',
  operatingRole: 'driver' });
await db.collection('drivers').doc('e2e-driver').set({
  uid: 'e2e-driver',
  vehicle: { category: 'zip', type: 'bike', model: 'E2E Bike', plate: 'E2E-1' },
  homeCity: 'lahore', availabilityState: 'offline', updatedAt: now,
}, { merge: true });

for (const [cat, base, km, min] of [
  ['move_loader',500,90,8],['move_pickup',800,120,10],
  ['move_van',1200,160,12],['move_truck',2000,220,15],['zip',100,60,5],
] as const) {
  const seed = buildPricingRuleSeed({ city:'lahore', category:cat,
    version:'e2e-1', baseFare:base, ratePerKm:km, ratePerMin:min,
    minFare:base, maxFare:200000 });
  await db.collection('pricingRules').doc(`lahore_${cat}`).set({...seed});
}
console.log('seeded', partners.length + 2, 'users +', 5, 'pricing rules');
