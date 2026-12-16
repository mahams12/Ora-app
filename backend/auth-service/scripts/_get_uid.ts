if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
async function main() {
  initializeApp({ projectId: 'ora-app-d8112' });
  const u = await getAuth().getUserByEmail('admin@ora.dev');
  console.log(u.uid);
  process.exit(0);
}
main();
