process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
for (const uid of ['fdPWLBUzmaPqiAJ5kn6BEm39VJZK','EcYk52tvkqy0hDG0GGdDryQUNzmY','GROMAsmPq0irE7e8XA4z6pVMIEj4','135DY5noaBOAPYY9VgeWBIhXDtNO','yNHVTxckpeH7UhQh8r5nwiRtQa5V']) {
  const d = await db.collection('drivers').doc(uid).get();
  const u = await db.collection('users').doc(uid).get();
  const ud = u.data() as any;
  console.log(uid);
  console.log('  driverDoc:', d.exists ? JSON.stringify({avail: d.data()?.availabilityState, lat: d.data()?.lastLat ?? d.data()?.location?.lat, lng: d.data()?.lastLng ?? d.data()?.location?.lng, freshUntil: d.data()?.freshUntilMs}) : 'MISSING');
  console.log('  user:', JSON.stringify({role: ud?.role, opRole: ud?.operatingRole, cargoStatus: ud?.vendorApplications?.cargo?.status, veh: ud?.vendorApplications?.cargo?.details?.vehicleType}));
}
