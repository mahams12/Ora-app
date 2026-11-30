import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sa = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(here, '../secrets/service-account.json');
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const db = getFirestore();
  const uid = 'admin-test-driver-001';
  const nowIso = new Date().toISOString();
  await db.collection('drivers').doc(uid).set({
    driverId: uid, userId: uid, fullName: 'Test Driver Ali', homeCity: 'Lahore',
    driverStatus: 'pending', applicationVersion: 1,
    vehicle: { category: 'sedan', make: 'Toyota', model: 'Corolla', year: 2020, color: 'White', plateNumber: 'LEA-1234' },
    documents: { cnicNumber: '35202-1234567-1', licenseNumber: 'LHR-DL-99887', licenseExpiry: '2028-01-01' },
    availabilityState: 'offline', onboardingSubmittedAt: nowIso, createdAt: nowIso, updatedAt: nowIso,
  });
  await db.collection('users').doc(uid).set({
    uid, role: 'passenger', driverStatus: 'pending', isActive: true, banned: false,
    displayName: 'Test Driver Ali', phoneNumber: '+923001112222', createdAt: nowIso, updatedAt: nowIso,
  });
  console.log('seeded', uid);
}
main().catch(e => { console.error(e); process.exit(1); });
