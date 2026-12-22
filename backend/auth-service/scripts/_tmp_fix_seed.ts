import admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
async function main() {
  await admin.firestore().doc('serviceListings/svc-listing-demo').update({
    categoryId: 'home_repair', subcategoryId: 'ac',
  });
  console.log('updated');
}
main();
