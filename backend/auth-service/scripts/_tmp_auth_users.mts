process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const res = await getAuth().listUsers(100);
for (const u of res.users) console.log(u.uid, '|', u.phoneNumber ?? '-', '|', u.email ?? '-');
