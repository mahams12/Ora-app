process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId: 'ora-app-d8112' });
const auth = getAuth();
const res = await auth.listUsers(20);
const sorted = res.users
  .map(u => ({ uid: u.uid, phone: u.phoneNumber, name: u.displayName, last: u.metadata.lastSignInTime }))
  .sort((a,b) => (b.last ?? '').localeCompare(a.last ?? ''));
for (const u of sorted.slice(0,8)) console.log(u.uid, u.phone, u.name, u.last);
