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
  const t1 = await token('0B6XFIwLjAORws9WJPjOnclkyL62');
  const res = await fetch(`${API}/marketplace/rental/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}`, 'Idempotency-Key': 'phone-verify-' + Date.now() },
    body: JSON.stringify({ listingId: 'n2NEKQkCnyFGwWRwzcdY', checkIn: '2027-02-10', checkOut: '2027-02-17', guests: 2, note: 'Phone verification request' }),
  });
  const j = (await res.json()) as any;
  console.log('HTTP', res.status, '| id:', j.data?.bookingId, '| status:', j.data?.status, '| total:', (j.data?.priceSnapshot?.totalMinor ?? 0) / 100, '| error:', j.error?.code ?? '');
}
main();
