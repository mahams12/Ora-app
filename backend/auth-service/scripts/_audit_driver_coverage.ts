import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';
initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
const db = getFirestore();

async function main() {
  const [driversSnap, usersSnap, vendorsSnap] = await Promise.all([
    db.collection('drivers').get(),
    db.collection('users').get(),
    db.collection('vendors').get(),
  ]);

  const driverIds = new Set(driversSnap.docs.map(d => d.id));
  const usersWithDriverStatus = usersSnap.docs.filter(d => {
    const s = d.data().driverStatus;
    return s === 'approved' || s === 'pending' || s === 'suspended' || s === 'rejected';
  });
  const orphanUsers = usersWithDriverStatus.filter(d => !driverIds.has(d.id));

  const cargoApps = usersSnap.docs.filter(d => {
    const c = (d.data().vendorApplications ?? {}).cargo;
    return c && typeof c === 'object' && c.status;
  });
  const logisticsVendors = vendorsSnap.docs.filter(d => d.data().kind === 'logistics');
  const otherVendorKinds = [...new Set(vendorsSnap.docs.map(d => d.data().kind))];

  console.log('drivers/ docs:', driversSnap.size);
  console.log('users w/ driverStatus:', usersWithDriverStatus.length,
    usersWithDriverStatus.map(d => `${d.id.slice(0,8)}:${d.data().driverStatus}`));
  console.log('users w/ driverStatus but NO drivers doc (gap):', orphanUsers.length,
    orphanUsers.map(d => `${d.id.slice(0,8)}:${d.data().driverStatus}`));
  console.log('cargo applications (users.vendorApplications.cargo):', cargoApps.length,
    cargoApps.map(d => `${d.id.slice(0,8)}:${d.data().vendorApplications.cargo.status}`));
  console.log('vendors kind=logistics:', logisticsVendors.length, '| all kinds:', otherVendorKinds);
  // operating roles
  const roles = usersSnap.docs.map(d => d.data().operatingRole).filter(Boolean);
  console.log('operatingRole values:', roles);
}
main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
