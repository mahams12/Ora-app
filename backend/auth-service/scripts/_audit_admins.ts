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
  const db = getFirestore();
  const auth = getAuth();
  const ops = await db.collection('adminOperators').get();
  console.log('=== adminOperators (' + ops.size + ') ===');
  for (const d of ops.docs) {
    const v = d.data();
    let au: any = null;
    try { au = await auth.getUser(d.id); } catch {}
    console.log(JSON.stringify({
      uid: d.id.slice(0, 12),
      email: v.email, name: v.displayName, role: v.role,
      status: v.status, perms: (v.permissions || []).length,
      createdBy: (v.createdBy || '').slice(0, 12), createdAt: v.createdAt,
      authEmail: au?.email ?? null, authDisabled: au?.disabled ?? null,
      lastSignIn: au?.metadata?.lastSignInTime ?? null,
    }));
  }
  const users = await auth.listUsers(100);
  console.log('=== auth users (' + users.users.length + ') ===');
  for (const u of users.users) {
    if (u.email && u.email.includes('admin')) {
      console.log(u.uid.slice(0, 12), u.email, 'disabled=' + u.disabled, 'created=' + u.metadata.creationTime);
    }
  }
  process.exit(0);
}
main();
