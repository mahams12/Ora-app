process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  ADMIN_OPERATORS_COLLECTION,
  ROLE_DEFAULT_PERMISSIONS,
  type AdminRole,
} from './src/admin/types';

const [email, password, roleArg] = process.argv.slice(2);
if (!email || !password) {
  console.error('usage: seed_admin_emulator_tmp.ts <email> <password> [role]');
  process.exit(2);
}
const role = (roleArg ?? 'super_admin') as AdminRole;

async function main() {
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({ projectId: 'oraapp-a9be5' });
  const auth = getAuth(app);
  const db = getFirestore(app);

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    await auth.updateUser(uid, { password, emailVerified: true });
    console.log(JSON.stringify({ event: 'auth_user_updated', uid, email }));
  } catch (err) {
    if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
    const created = await auth.createUser({
      email,
      password,
      displayName: 'ORA Admin',
      emailVerified: true,
    });
    uid = created.uid;
    console.log(JSON.stringify({ event: 'auth_user_created', uid, email }));
  }

  const ref = db.collection(ADMIN_OPERATORS_COLLECTION).doc(uid);
  const snap = await ref.get();
  const nowIso = new Date().toISOString();
  const doc = {
    uid,
    role,
    permissions: [...ROLE_DEFAULT_PERMISSIONS[role]],
    status: 'active',
    displayName: 'ORA Admin',
    email,
    updatedAt: nowIso,
    ...(snap.exists ? {} : { createdAt: nowIso, createdBy: 'seed_script' }),
  };
  if (snap.exists) await ref.update(doc);
  else await ref.set(doc);
  console.log(
    JSON.stringify({
      event: snap.exists ? 'operator_updated' : 'operator_created',
      uid,
      role,
      permissionCount: doc.permissions.length,
    }),
  );
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
