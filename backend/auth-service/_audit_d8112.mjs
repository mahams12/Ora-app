import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getDatabase } from 'firebase-admin/database';
import { getStorage } from 'firebase-admin/storage';
import { readFileSync } from 'fs';

const sa = JSON.parse(readFileSync('/Users/jazimsaeed/Ora-app/backend/auth-service/secrets/service-account.json'));
const app = initializeApp({
  credential: cert(sa),
  projectId: 'ora-app-d8112',
  databaseURL: 'https://ora-app-d8112-default-rtdb.asia-southeast1.firebasedatabase.app',
  storageBucket: 'ora-app-d8112.firebasestorage.app',
});

// Auth users
let authCount = 0, providers = new Set(), lastSignIns = [];
try {
  let page;
  do {
    const r = await getAuth(app).listUsers(1000, page);
    authCount += r.users.length;
    r.users.forEach(u => { u.providerData.forEach(p => providers.add(p.providerId)); if (u.metadata.lastSignInTime) lastSignIns.push(u.metadata.lastSignInTime); });
    page = r.pageToken;
  } while (page && authCount < 5000);
  lastSignIns.sort();
  console.log(`AUTH users=${authCount} providers=[${[...providers]}] lastSignIn_latest=${lastSignIns.at(-1)||'none'} oldest=${lastSignIns[0]||'none'}`);
} catch(e) { console.log('AUTH err:', e.message.slice(0,120)); }

// Firestore
try {
  const db = getFirestore(app);
  const cols = await db.listCollections();
  const out = [];
  for (const c of cols) {
    try { const agg = await c.count().get(); out.push(`${c.id}=${agg.data().count}`); }
    catch { out.push(`${c.id}=?`); }
  }
  console.log('FIRESTORE cols:', out.join(', '));
} catch(e) { console.log('FIRESTORE err:', e.message.slice(0,150)); }

// RTDB
try {
  const rtdb = getDatabase(app);
  const snap = await rtdb.ref('/').get();
  const v = snap.val();
  console.log('RTDB top-level keys:', v ? Object.keys(v).join(', ') : '(empty)', '| total bytes:', JSON.stringify(v||{}).length);
} catch(e) { console.log('RTDB err:', e.message.slice(0,150)); }

// Storage
try {
  const [buckets] = await getStorage(app).bucket().getFiles().then(()=>[null]).catch(()=>[null]) && [];
  const [files, , meta] = await getStorage(app).bucket().getFiles({ maxResults: 1000 });
  console.log('STORAGE files:', files.length, 'in ora-app-d8112.firebasestorage.app');
} catch(e) { console.log('STORAGE err:', e.message.slice(0,150)); }
