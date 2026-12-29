process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const auth = getAuth();
const db = getFirestore();
const PHONE = '+923009999001';
let user;
try { user = await auth.getUserByPhoneNumber(PHONE); }
catch { user = await auth.createUser({ phoneNumber: PHONE }); }
const uid = user.uid;
await db.collection('users').doc(uid).set(
  { uid, phoneNumber: PHONE, displayName: 'Device Van Driver', role: 'driver',
    driverStatus: 'approved', activeMode: 'driver', isActive: true, banned: false },
  { merge: true });
await db.collection('drivers').doc(uid).set(
  { uid, fullName: 'Device Van Driver',
    vehicle: { category: 'van', make: 'Toyota', model: 'Hiace', year: 2021, color: 'White', plateNumber: 'VAN-7001' },
    homeCity: 'lahore', availabilityState: 'offline', updatedAt: new Date().toISOString() },
  { merge: true });
await db.collection('walletAccounts').doc(uid).set(
  { uid, balanceMinor: 200000, updatedAt: new Date().toISOString() }, { merge: true });
console.log('driver uid=' + uid);
