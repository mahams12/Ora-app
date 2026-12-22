process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
const PHONE = '+923003333333';
async function main() {
  if (!getApps().length) initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
  const auth = getAuth();
  let uid: string;
  try {
    uid = (await auth.getUserByPhoneNumber(PHONE)).uid;
  } catch {
    uid = (await auth.createUser({ phoneNumber: PHONE })).uid;
  }
  const db = getFirestore();
  const now = new Date().toISOString();
  await db.collection('users').doc(uid).set({
    uid,
    phone: PHONE,
    name: 'Test Logistics Partner',
    role: 'vendor',
    operatingRole: 'logistics_partner',
    isActive: true,
    banned: false,
    vendorApplications: {
      cargo: {
        status: 'approved',
        appliedAt: now,
        reviewedAt: now,
        details: { vehicleType: 'loader rickshaw' },
      },
    },
    createdAt: now,
    updatedAt: now,
  }, { merge: true });
  console.log('partner seeded', PHONE, 'uid=' + uid);
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
