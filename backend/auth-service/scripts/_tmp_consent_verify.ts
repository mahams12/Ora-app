import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const API = 'http://127.0.0.1:8080/v1';
const VENDOR = 'NzRb9HVsGVMY3wggyuCMpgd6auT2';
const LISTING = 'n2NEKQkCnyFGwWRwzcdY';

if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });

async function token(uid: string): Promise<string> {
  const custom = await getAuth().createCustomToken(uid);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  return ((await res.json()) as any).idToken;
}

async function call(method: string, path: string, tok: string, body?: any) {
  const res = await fetch(`${API}${path}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json: any = null; try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

async function main() {
  const tv = await token(VENDOR);

  // 1. consent absent → detail ownerPhone must be null
  let d = await call('GET', `/marketplace/rental/listings/${LISTING}`, tv);
  console.log('1. consent absent → ownerPhone:', (d.json?.data ?? {}).ownerPhone, '(expect null)');

  // 2. browse never carries phone
  const b = await call('GET', '/marketplace/rental/listings', tv);
  const blob = JSON.stringify(b.json);
  console.log('2. browse phone-free:', !blob.includes('ownerPhone') && !blob.includes('+923012345678') ? 'PASS' : 'FAIL');

  // 3. PATCH consent true
  const p1 = await call('PATCH', '/vendors/rental', tv, { publicPhoneConsent: true });
  console.log('3. enable consent:', p1.status, JSON.stringify(p1.json).slice(0,200));

  // 4. detail now exposes phone
  d = await call('GET', `/marketplace/rental/listings/${LISTING}`, tv);
  console.log('4. consent on → ownerPhone:', (d.json?.data ?? {}).ownerPhone, '(expect +923012345678)');

  // 5. browse STILL never carries phone even with consent on
  const b2 = await call('GET', '/marketplace/rental/listings', tv);
  const blob2 = JSON.stringify(b2.json);
  console.log('5. browse still phone-free:', !blob2.includes('+923012345678') ? 'PASS' : 'FAIL');

  // 6. PATCH consent false → hidden again
  await call('PATCH', '/vendors/rental', tv, { publicPhoneConsent: false });
  d = await call('GET', `/marketplace/rental/listings/${LISTING}`, tv);
  console.log('6. consent off → ownerPhone:', (d.json?.data ?? {}).ownerPhone, '(expect null)');

  // 7. application-status reflects the flag for the toggle UI
  const st = await call('GET', '/vendors/rental/application-status', tv);
  console.log('7. status exposes flag:', (st.json?.data ?? {}).publicPhoneConsent, '(expect false)');

  // 8. validation: non-boolean rejected
  const bad = await call('PATCH', '/vendors/rental', tv, { publicPhoneConsent: 'yes' });
  console.log('8. non-boolean rejected:', bad.status, bad.json?.error?.code ?? '', '(expect 400)');
}
main().catch((e) => { console.error(e); process.exit(1); });
