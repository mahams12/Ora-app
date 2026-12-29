import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
const app = initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore(app);
const snap = await db.collection('users').get();
for (const d of snap.docs) {
  const u = d.data();
  console.log([
    d.id.slice(0, 8), u.phone ?? '-', 'role=' + (u.role ?? '-'),
    'activeMode=' + (u.activeMode ?? '-'), 'opRole=' + (u.operatingRole ?? '-'),
    'driver=' + (u.driverStatus ?? '-'),
    'vendorApps=' + Object.keys(u.vendorApplications ?? {}).join('+') || 'none',
  ].join(' | '));
}
