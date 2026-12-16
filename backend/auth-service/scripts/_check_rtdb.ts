if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}
import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';

async function main() {
  initializeApp({
    projectId: 'ora-app-d8112',
    databaseURL: 'https://ora-app-d8112-default-rtdb.local-emulator.local',
  });
  const db = getDatabase();
  for (const p of ['chatMessages', 'chatInbox', 'chatAccess']) {
    const snap = await db.ref(p).get();
    console.log(p + ':', JSON.stringify(snap.val(), null, 1).slice(0, 1200));
  }
  process.exit(0);
}
main();
