process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const d = await db.collection('users').doc('EcYk52tvkqy0hDG0GGdDryQUNzmY').get();
const f = d.data()!;
console.log(JSON.stringify(f.vendorApplications?.cargo?.details ?? f.vendorApplications ?? {}, null, 1).slice(0, 2000));
process.exit(0);
