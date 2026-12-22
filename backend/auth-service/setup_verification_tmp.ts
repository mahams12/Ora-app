process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { buildPricingRuleSeed } from './src/pricing/pricing_rules_repository';

const CUSTOMER_PHONE = '+923001111111';
const PARTNER_PHONE = '+923003333333';
// Small real JPEG (valid header) — cargo photo + partner vehicle/avatar test image.
const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQBAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhADEAAAAT//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAv/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8BP//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8BP//Z';

async function ensureUser(phone: string, name: string) {
  const auth = getAuth();
  let uid: string;
  try { uid = (await auth.getUserByPhoneNumber(phone)).uid; }
  catch { uid = (await auth.createUser({ phoneNumber: phone })).uid; }
  return uid;
}

async function main() {
  if (!getApps().length) initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
  const db = getFirestore();
  const now = new Date().toISOString();

  // 1) Move pricing rules — whole-PKR units (NOT paisa).
  for (const cat of ['move_loader', 'move_pickup', 'move_van', 'move_truck'] as const) {
    const seed = buildPricingRuleSeed({
      city: 'lahore', category: cat, version: 'local-device-1',
      baseFare: 150, ratePerKm: 90, ratePerMin: 6, minFare: 200, maxFare: 30000,
    });
    await db.collection('pricingRules').doc(`lahore_${cat}`).set(seed);
  }
  console.log('pricing: 4 move categories seeded');

  // 2) Customer user doc
  const customerUid = await ensureUser(CUSTOMER_PHONE, 'Test Customer');
  await db.collection('users').doc(customerUid).set({
    uid: customerUid, phone: CUSTOMER_PHONE, name: 'Test Customer',
    role: 'passenger', isActive: true, createdAt: now, updatedAt: now,
  }, { merge: true });
  console.log('customer uid', customerUid);

  // 3) Partner: approved logistics partner w/ vehicle photo + avatar
  const partnerUid = await ensureUser(PARTNER_PHONE, 'Test Logistics Partner');
  await db.collection('users').doc(partnerUid).set({
    uid: partnerUid, phone: PARTNER_PHONE, name: 'Test Logistics Partner',
    role: 'vendor', operatingRole: 'logistics_partner', isActive: true,
    avatarData: PHOTO,
    vendorApplications: {
      cargo: {
        type: 'cargo', status: 'approved',
        appliedAt: now, reviewedAt: now,
        vehiclePhotoData: PHOTO,
        details: { vehicleType: 'loader rickshaw', vehicleMake: 'United', plateNumber: 'LEA-4321', city: 'lahore' },
      },
    },
    createdAt: now, updatedAt: now,
  }, { merge: true });
  console.log('partner uid', partnerUid);

  // 4) Partner wallet — positive balance
  await db.collection('walletAccounts').doc(partnerUid).set({
    userId: partnerUid, balanceMinor: 500000, currency: 'PKR',
    createdAt: now, updatedAt: now, version: 1,
  });
  console.log('wallet +Rs5000');
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
