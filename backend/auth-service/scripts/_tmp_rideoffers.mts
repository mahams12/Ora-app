process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const d = await db.collection('rides').doc('3ad18951-b678-4349-a68f-5fa3ce55544f').get();
const f = d.data()!;
console.log('status:', f.status, '| assignedDriver:', f.assignedDriverId);
console.log('offer-ish keys:', Object.keys(f).filter(k=>/offer|driver|assign/i.test(k)));
for (const k of Object.keys(f).filter(k=>/offer|driver|assign/i.test(k))) console.log(' ',k,'=',JSON.stringify(f[k]).slice(0,300));
// also check top-level offers collection
const col = await db.collection('offers').where('rideId','==','3ad18951-b678-4349-a68f-5fa3ce55544f').get().catch(()=>null);
if (col) for (const o of col.docs) console.log('TOPLEVEL', o.id, JSON.stringify(o.data()).slice(0,300));
process.exit(0);
