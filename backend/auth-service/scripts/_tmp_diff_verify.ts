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
  // admin token: use same script as step6 admin scripts
  const { execSync } = await import('child_process');
  void execSync;

  const cur = await call('GET', `/marketplace/rental/listings/${LISTING}`, tv);
  const l = cur.json?.data ?? cur.json;
  console.log('before: price', l.priceMinor, 'status', l.status, 'v', l.version);

  const full: any = {
    title: l.title, propertyType: l.propertyType, description: l.description,
    city: l.city, area: l.area, address: l.address, priceMinor: 8700000,
    priceUnit: l.priceUnit, maxGuests: l.maxGuests, bedrooms: l.bedrooms,
    amenities: l.amenities, rules: l.rules,
    expectedVersion: l.version,
  };
  const edit = await call('PATCH', `/marketplace/rental/listings/${LISTING}`, tv, full);
  const e = edit.json?.data ?? edit.json;
  console.log('PATCH err:', JSON.stringify(edit.json)?.slice(0,200));
  console.log('PATCH:', edit.status, '| status now:', e?.status, '| snapshot:', e?.preEditSnapshot ? 'CAPTURED' : 'missing', '| snap.price:', e?.preEditSnapshot?.priceMinor, '| new price:', e?.priceMinor);

  const sub = await call('POST', `/marketplace/rental/listings/${LISTING}/submit`, tv, { expectedVersion: e?.version });
  console.log('submit:', sub.status, sub.json?.error?.code ?? 'ok');
  const ta = await token('DZ6SBX0hu4Sbikn1wuPdUBdmGwd2');
  const det = await call('GET', `/admin/rental/listings/${LISTING}`, ta);
  const d = det.json?.data ?? det.json;
  console.log('admin detail:', det.status, '| snapshot present:', !!d?.preEditSnapshot, '| snap price:', d?.preEditSnapshot?.priceMinor, '| current price:', d?.priceMinor, '| status:', d?.status);

}
main().catch((e) => { console.error(e); process.exit(1); });
