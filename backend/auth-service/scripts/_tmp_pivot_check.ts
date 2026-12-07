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
  const t = await token('0B6XFIwLjAORws9WJPjOnclkyL62');
  const h = { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' };
  // booking endpoints should now 404
  for (const [method, path] of [
    ['GET', '/marketplace/rental/bookings?role=customer'],
    ['POST', '/marketplace/rental/bookings'],
    ['GET', '/marketplace/rental/bookings/rbk-19f0cbd8-1b8c-40dc-852d-2b1271d051e0'],
    ['GET', '/marketplace/rental/listings/n2NEKQkCnyFGwWRwzcdY/availability'],
  ] as const) {
    const r = await fetch(`${API}${path}`, { method, headers: h, body: method === 'POST' ? '{}' : undefined });
    const j = (await r.json()) as any;
    console.log(method, path.slice(0, 60), '-> HTTP', r.status, j.error?.code ?? '');
  }
  // listings + inquiries should still work
  const l = await fetch(`${API}/marketplace/rental/listings?city=Lahore`, { headers: h });
  const lj = (await l.json()) as any;
  console.log('listings -> HTTP', l.status, 'count:', lj.data?.items?.length ?? lj.data?.listings?.length);
  const iq = await fetch(`${API}/marketplace/rental/inquiries`, { headers: h });
  console.log('inquiries -> HTTP', iq.status);
}
main();
