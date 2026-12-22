import * as admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
const db = admin.firestore();
(async () => {
  await db.collection('users').doc('qLeN7vSTbxl4gusP9XiSRGdYAhqG')
    .update({'vendorApplications.cargo.details.vehicleYear': 2019});
  console.log('patched vehicleYear → 2019');
  process.exit(0);
})();
