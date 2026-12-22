process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const d = await db.collection('rides').doc('3ad18951-b678-4349-a68f-5fa3ce55544f').get();
const f = d.data()!;
console.log('ride status:', f.status, '| state:', f.state, '| driver:', f.assignedDriverId, '| fare:', f.agreedFareMinor);
const w = await db.collection('partnerWallets').doc('EcYk52tvkqy0hDG0GGdDryQUNzmY').get().catch(()=>null);
if (w?.exists) { const wf=w.data()!; console.log('wallet balanceMinor:', wf.balanceMinor); }
// find wallet doc if different collection name
const cols = await db.listCollections();
console.log('collections:', cols.map(c=>c.id).filter(c=>/wallet|ledger/i.test(c.id)).join(','));
process.exit(0);
