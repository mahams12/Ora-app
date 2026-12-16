if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  initializeApp({ projectId: 'ora-app-d8112' });
  const uid = 'vOeBqqBuYd6RKlDcpliPgRNwUBUB';
  await getAuth().deleteUser(uid).catch(() => {});
  await getFirestore().collection('adminOperators').doc(uid).delete();
  console.log('cleaned', uid);
  process.exit(0);
}
main();
