process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

async function main() {
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({ projectId: 'oraapp-a9be5' });
  const auth = getAuth(app);
  const db = getFirestore(app);

  const listed = await auth.listUsers(100);
  const emails = listed.users.map((u) => ({ uid: u.uid, email: u.email, disabled: u.disabled }));
  console.log('AUTH USERS:', JSON.stringify(emails, null, 2));

  const ops = await db.collection('adminOperators').get();
  console.log(
    'ADMIN OPERATORS:',
    JSON.stringify(
      ops.docs.map((d) => d.data()),
      null,
      2,
    ),
  );
}

main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e); process.exit(1); });
