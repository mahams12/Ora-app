// Phone-login E2E accounts for physical devices (auth emulator).
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId:'oraapp-a9be5' });
const auth = getAuth(); const db = getFirestore();
const now = new Date().toISOString();

const accounts: Array<{phone:string; name:string; kind:string; vehicleType?:string; capacityKg?:number}> = [
  { phone:'+923001110001', name:'E2E Passenger', kind:'passenger' },
  { phone:'+923001110101', name:'Partner Bikes', kind:'cargo', vehicleType:'Bicycle', capacityKg:100 },
  { phone:'+923001110102', name:'Partner Three Wheeler', kind:'cargo', vehicleType:'Loader Rickshaw', capacityKg:500 },
  { phone:'+923001110103', name:'Partner Pickup', kind:'cargo', vehicleType:'Shehzore', capacityKg:1500 },
  { phone:'+923001110104', name:'Partner Van', kind:'cargo', vehicleType:'Cargo Van', capacityKg:3000 },
  { phone:'+923001110105', name:'Partner Truck', kind:'cargo', vehicleType:'Truck / Lorry', capacityKg:10000 },
  { phone:'+923001110106', name:'Partner Trailer', kind:'cargo', vehicleType:'Container Truck', capacityKg:25000 },
  { phone:'+923001110107', name:'Partner Specialized', kind:'cargo', vehicleType:'Forklift', capacityKg:8000 },
  { phone:'+923001110108', name:'Partner Freight', kind:'cargo', vehicleType:'Cargo Ship', capacityKg:100000 },
  { phone:'+923001110201', name:'E2E Driver Zip', kind:'driver' },
];

for (const a of accounts) {
  let user;
  try { user = await auth.getUserByPhoneNumber(a.phone); }
  catch { user = await auth.createUser({ phoneNumber: a.phone, displayName: a.name }); }
  const uid = user.uid;
  const base: Record<string,unknown> = { uid, phoneNumber:a.phone, displayName:a.name,
    isActive:true, banned:false, createdAt:now, updatedAt:now };
  if (a.kind==='passenger') {
    await db.collection('users').doc(uid).set({...base, role:'passenger', driverStatus:'none'}, {merge:true});
  } else if (a.kind==='driver') {
    await db.collection('users').doc(uid).set({...base, role:'driver', driverStatus:'approved',
      operatingRole:'driver'}, {merge:true});
    await db.collection('drivers').doc(uid).set({ uid,
      vehicle:{ category:'zip', type:'bike', model:'E2E Bike', plate:'E2E-1' },
      homeCity:'lahore', availabilityState:'offline', updatedAt:now }, {merge:true});
    await db.collection('walletAccounts').doc(uid).set({ userId:uid, balanceMinor:10_000_000,
      currency:'PKR', points:100000, createdAt:now, updatedAt:now, version:1 }, {merge:true});
  } else {
    await db.collection('users').doc(uid).set({...base, role:'vendor', driverStatus:'none',
      operatingRole:'logistics_partner',
      vendorApplications:{ cargo:{ status:'approved',
        details:{ city:'Lahore', vehicleType:a.vehicleType, capacityKg:a.capacityKg,
          loadCapacity:`${a.capacityKg} kg` } } } }, {merge:true});
    await db.collection('walletAccounts').doc(uid).set({ userId:uid, balanceMinor:10_000_000,
      currency:'PKR', points:100000, createdAt:now, updatedAt:now, version:1 }, {merge:true});
  }
  console.log(`${a.phone}  ${a.name}  uid=${uid}`);
}
console.log('done');
