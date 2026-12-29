process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
for (const ns of ['ora-app-d8112-default-rtdb', 'oraapp-a9be5-default-rtdb']) {
  const app = initializeApp({ projectId: 'ora-app-d8112', databaseURL: `https://${ns}.local-emulator.local` }, ns);
  const db = getDatabase(app);
  try {
    const snap = await db.ref('geoPresence').get();
    console.log(ns, '→ children:', snap.numChildren());
    let i = 0;
    snap.forEach(c => { if (i++ < 6) console.log('   ', c.key, JSON.stringify(c.val()).slice(0,120)); });
  } catch (e) { console.log(ns, 'error:', (e as Error).message.slice(0,120)); }
}
process.exit(0);
