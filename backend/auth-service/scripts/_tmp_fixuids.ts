process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
async function main() {
  const REAL_CUSTOMER = 'ZoEr9IsoreW0LXBs79OSNIIcE0ZE';
  // Move the verification ride to the uid the phone sign-in resolves to.
  await db.collection('rides').doc('c7cc1c75-7f39-4e80-a9ae-7fe00913e171').update({
    passengerId: REAL_CUSTOMER,
  });
  // Ensure the real customer doc has a display name.
  await db.collection('users').doc(REAL_CUSTOMER).set(
    { displayName: 'Ahmed Raza' },
    { merge: true },
  );
  // The rating seeded as rater redesign-customer-1 → point at the real doc
  // so the reviewer name resolves.
  await db.collection('ratings').doc('redesign-rate-1').update({
    raterId: REAL_CUSTOMER,
  });
  console.log('migrated');
}
main();
