import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
async function token(uid: string): Promise<string> {
  const custom = await getAuth().createCustomToken(uid);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  return ((await res.json()) as any).idToken;
}
async function main() {
  const t = await token('0B6XFIwLjAORws9WJPjOnclkyL62');
  for (const id of ['n2NEKQkCnyFGwWRwzcdY', 'eIQhM3KAIH8HIgYfRCDi']) {
    const r = await fetch(`http://127.0.0.1:8080/v1/marketplace/rental/listings/${id}`, { headers: { Authorization: `Bearer ${t}` } });
    const j = (await r.json()) as any;
    console.log(id.slice(0, 8), '-> HTTP', r.status, '| ownerPhone:', JSON.stringify(j.data?.ownerPhone), '| title:', j.data?.title?.slice(0, 25));
  }
}
main();
