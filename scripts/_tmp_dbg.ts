import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
async function main() {
  const custom = await getAuth().createCustomToken('NzRb9HVsGVMY3wggyuCMpgd6auT2');
  const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  const tok = ((await res.json()) as any).idToken;
  const r = await fetch('http://127.0.0.1:8080/v1/marketplace/rental/listings/n2NEKQkCnyFGwWRwzcdY', { headers: { Authorization: `Bearer ${tok}` } });
  const j = await r.json();
  console.log(r.status, JSON.stringify(j).slice(0, 600));
}
main();
