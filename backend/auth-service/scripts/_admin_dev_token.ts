import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function main() {
  const uid = process.argv[2];
  if (!uid) { console.error('usage: _admin_dev_token.ts <uid>'); process.exit(2); }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sa = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(here, '../secrets/service-account.json');
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const custom = await getAuth().createCustomToken(uid);
  const apiKey = 'AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ';
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
    ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com`
    : 'https://identitytoolkit.googleapis.com';
  const res = await fetch(
    `${authHost}/v1/accounts:signInWithCustomToken?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const json = (await res.json()) as { idToken?: string; error?: { message: string } };
  if (!res.ok || !json.idToken) {
    console.error(JSON.stringify(json));
    process.exit(1);
  }
  console.log(json.idToken);
}
main().catch((e) => { console.error(e); process.exit(1); });
