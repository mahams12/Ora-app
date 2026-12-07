import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const API = 'http://127.0.0.1:8080/v1';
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
  const t1 = await token('AQLQjCfBw3W17kfgzziM6po1Nh33');
  const res = await fetch(`${API}/marketplace/rental/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}`, 'Idempotency-Key': 'phone-inq-' + Date.now() },
    body: JSON.stringify({ listingId: 'n2NEKQkCnyFGwWRwzcdY', body: 'Is the apartment available for a 2-month stay starting February?' }),
  });
  const j = (await res.json()) as any;
  console.log('HTTP', res.status, '| thread:', j.data?.thread?.id, '| status:', j.data?.thread?.status, '| error:', j.error?.code ?? '');
}
main();
