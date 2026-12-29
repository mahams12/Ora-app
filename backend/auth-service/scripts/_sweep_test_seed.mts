process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const now = new Date().toISOString();
await db.collection('adminOperators').doc('audit-op').set({
  role: 'super_admin', status: 'active', displayName: 'Audit Op',
  email: 'ops@ora.dev',
  permissions: ['admin.access', 'config.read', 'config.write', 'drivers.suspend'],
});
await db.collection('users').doc('swdrv').set({
  uid: 'swdrv', role: 'driver', driverStatus: 'approved',
  operatingRole: 'driver', isActive: true, banned: false,
});
await db.collection('drivers').doc('swdrv').set({
  driverId: 'swdrv', userId: 'swdrv', availabilityState: 'online',
  createdAt: now, updatedAt: now,
});
await db.collection('walletAccounts').doc('swdrv').set({
  userId: 'swdrv', balanceMinor: 75000, currency: 'PKR', version: 1,
});
await db.collection('drivers').doc('swdrv2').set({
  driverId: 'swdrv2', userId: 'swdrv2', availabilityState: 'online',
  createdAt: now, updatedAt: now,
});
await db.collection('users').doc('swdrv2').set({
  uid: 'swdrv2', role: 'driver', driverStatus: 'approved',
  operatingRole: 'driver', isActive: true, banned: false,
});
await db.collection('walletAccounts').doc('swdrv2').set({
  userId: 'swdrv2', balanceMinor: 150000, currency: 'PKR', version: 1,
});
console.log('seeded: swdrv Rs750 online, swdrv2 Rs1500 online');
