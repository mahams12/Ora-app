process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const auth = getAuth();
  const authUsers = await auth.listUsers(100);
  console.log('=== AUTH USERS ===');
  for (const u of authUsers.users) console.log(u.uid.slice(0,12), u.phoneNumber);
  console.log('=== FIRESTORE users ===');
  const users = await db.collection('users').get();
  for (const d of users.docs) {
    const u = d.data();
    const va = u.vendorApplications ? Object.keys(u.vendorApplications) : [];
    console.log(d.id.slice(0,12), u.phoneNumber, 'role:', u.role, 'driverStatus:', u.driverStatus, 'vendorApps:', JSON.stringify(va), u.vendorApplications ? JSON.stringify(Object.fromEntries(Object.entries(u.vendorApplications).map(([k,v]:any)=>[k,v.status]))) : '');
  }
  console.log('=== pricingRules ===');
  const pr = await db.collection('pricingRules').get();
  for (const d of pr.docs) console.log(d.id);
  console.log('=== rides ===');
  const rides = await db.collection('rides').get();
  for (const d of rides.docs) { const r = d.data(); console.log(d.id.slice(0,8), r.state, r.serviceType, r.category); }
  console.log('=== drivers ===');
  const drivers = await db.collection('drivers').get();
  for (const d of drivers.docs) { const dr = d.data(); console.log(d.id.slice(0,12), dr.availabilityState, JSON.stringify(dr.vehicle||{})); }
}
main();
