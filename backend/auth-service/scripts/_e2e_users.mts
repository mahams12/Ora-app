process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('users').get();
for (const d of snap.docs) {
  const u = d.data() as any;
  const cargo = u.vendorApplications?.cargo;
  console.log(d.id, '|', u.phoneNumber ?? u.phone ?? '', '|', u.role, '|', u.driverStatus, '|', u.operatingRole ?? '-', '|', cargo ? `${cargo.status}:${cargo.details?.vehicleType ?? '-'}:${cargo.details?.capacityKg ?? cargo.details?.loadCapacity ?? '-'}` : '-');
}
