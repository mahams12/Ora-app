/**
 * Bootstrap the first admin operator (RBAC matrix §5: first super_admin via
 * script only; subsequent grants via POST /v1/admin/operators).
 *
 * Creates (or finds) the Firebase Auth email user, then writes
 * adminOperators/{uid} with the role's default permission set. NEVER touches
 * users/{uid}.role — admin identity is independent of app role.
 *
 * usage: npx tsx scripts/seed_admin_operator.ts <email> <password> [role]
 */
// Fail-closed to the local emulator suite by default — running this script
// bare must never touch the real project. Explicit cloud-connected operator
// seeding requires ORA_ALLOW_PRODUCTION_FIREBASE=true.
if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

import { initializeApp, cert, getApps, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADMIN_OPERATORS_COLLECTION,
  ROLE_DEFAULT_PERMISSIONS,
  ADMIN_ROLES,
  type AdminRole,
} from '../src/admin/types';

const [email, password, roleArg] = process.argv.slice(2);
if (!email || !password) {
  console.error(
    'usage: seed_admin_operator.ts <email> <password> [super_admin|ops_admin|verification_admin|support_admin|finance_admin|analyst]',
  );
  process.exit(2);
}
const role: AdminRole =
  roleArg && (ADMIN_ROLES as readonly string[]).includes(roleArg)
    ? (roleArg as AdminRole)
    : 'super_admin';

const here = path.dirname(fileURLToPath(import.meta.url));
const saPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ??
  path.join(here, '../secrets/service-account.json');

async function main() {
  if (!getApps().length) {
    if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE === 'true') {
      initializeApp({ credential: cert(saPath) });
    } else {
      initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID ?? 'ora-app-d8112' });
    }
  }
  const auth = getAuth();
  const db = getFirestore();

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    console.log(JSON.stringify({ event: 'auth_user_exists', uid, email }));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== 'auth/user-not-found') throw err;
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
  if (snap.exists) {
    await ref.update(doc);
  } else {
    await ref.set(doc);
  }
  console.log(
    JSON.stringify({
      event: snap.exists ? 'operator_updated' : 'operator_created',
      uid,
      role,
      permissionCount: doc.permissions.length,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
