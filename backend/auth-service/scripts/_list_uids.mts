process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const snap = await db.collection('users').get();
for (const d of snap.docs) {
  const u = d.data();
  if ((u.phoneNumber ?? '').startsWith('+923001110')) {
    const drv = await db.collection('drivers').doc(d.id).get();
    const wa = await db.collection('walletAccounts').doc(d.id).get();
    const apps = Object.entries(u.vendorApplications ?? {}).map(([k,v])=>`${k}:${(v as any).status}`).join(',');
    console.log(d.id, u.phoneNumber, 'role='+(u.role??''), 'drvStatus='+(u.driverStatus??''), apps, 'avail='+(drv.data()?.availabilityState??'-'), 'bal='+(wa.data()?.balanceMinor??'-'));
  }
}
