import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const API = 'http://127.0.0.1:8080/v1';
const VENDOR = 'NzRb9HVsGVMY3wggyuCMpgd6auT2';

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
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': `del-test-${Math.random().toString(36).slice(2)}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  void 0;
  let json: any = null; try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

async function main() {
  const tv = await token(VENDOR);
  // create a throwaway listing
  const create = await call('POST', '/marketplace/rental/listings', tv, {
    title: 'DELETE-ME test listing', propertyType: 'apartments_flats',
    description: 'temporary listing for delete verification', city: 'Lahore', area: 'Test',
    address: 'Test street 1, Lahore', priceMinor: 100000, priceUnit: 'month', amenities: [], rules: [],
  });
  const id = (create.json?.data ?? create.json)?.listingId;
  console.log('created:', create.status, id);
  if (!id) { console.log(JSON.stringify(create.json).slice(0, 300)); return; }

  // delete it
  const del = await call('DELETE', `/marketplace/rental/listings/${id}`, tv);
  console.log('DELETE:', del.status, del.json?.error?.code ?? 'ok');

  // owner can no longer see it
  const aft = await call('GET', `/marketplace/rental/listings/${id}`, tv);
  console.log('GET after delete:', aft.status, aft.json?.error?.code ?? '');

  // not in vendor's own list
  const mine = await call('GET', '/marketplace/rental/listings?vendor=mine', tv);
  const rows = (mine.json?.data?.listings ?? mine.json?.data ?? []);
  const found = Array.isArray(rows) ? rows.some((r: any) => r.listingId === id) : 'shape?';
  console.log('in vendor list after delete:', found);

  // cross-vendor delete of the real Gulberg listing forbidden
  const tg = await token('AQLQjCfBw3W17kfgzziM6po1Nh33');
  const x = await call('DELETE', '/marketplace/rental/listings/n2NEKQkCnyFGwWRwzcdY', tg);
  console.log('non-owner delete:', x.status, x.json?.error?.code ?? '');
}
main().catch((e) => { console.error(e); process.exit(1); });
