import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const API = 'http://127.0.0.1:8080/v1';
const GUEST1 = 'AQLQjCfBw3W17kfgzziM6po1Nh33';
const GUEST2 = '0B6XFIwLjAORws9WJPjOnclkyL62';
const VENDOR = 'NzRb9HVsGVMY3wggyuCMpgd6auT2';
const LISTING = 'n2NEKQkCnyFGwWRwzcdY';
const BK_CONFIRMED = 'rbk-a9d53deb-86d7-45a9-ae95-e3748226c867';
const BK_CANCELLED = 'rbk-9a737694-2468-4320-afae-1297125f4003';

if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });

async function token(uid: string): Promise<string> {
  const custom = await getAuth().createCustomToken(uid);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  const j = (await res.json()) as any;
  return j.idToken;
}

async function call(method: string, path: string, tok: string | null, body?: any, headers?: Record<string, string>) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...(headers ?? {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json: any = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

function report(name: string, expect: string, got: { status: number; json: any }) {
  const code = got.json?.error?.code ?? got.json?.code ?? '';
  const pass = expect.split('/').includes(String(got.status));
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}: HTTP ${got.status} ${code} (expect ${expect})`);
}

async function main() {
  const [t1, t2, tv] = await Promise.all([token(GUEST1), token(GUEST2), token(VENDOR)]);

  report('1  cross-guest booking read', '403/404', await call('GET', `/marketplace/rental/bookings/${BK_CONFIRMED}`, t2));
  report('2  customer uses vendor-action', '403/404', await call('POST', `/marketplace/rental/bookings/${BK_CONFIRMED}/vendor-action`, t1, { action: 'confirm' }));
  report('3  accept terminal cancelled', '409', await call('POST', `/marketplace/rental/bookings/${BK_CANCELLED}/vendor-action`, tv, { action: 'accept' }));
  report('4  confirm already-confirmed', '409', await call('POST', `/marketplace/rental/bookings/${BK_CONFIRMED}/vendor-action`, tv, { action: 'confirm' }));
  report('5  garbage token', '401', await call('GET', '/marketplace/rental/bookings?role=customer', 'garbage.token.here'));
  report('6  no token', '401', await call('POST', '/marketplace/rental/bookings', null, { listingId: LISTING, checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 2 }));
  report('7  checkout<checkin', '400', await call('POST', '/marketplace/rental/bookings', t2, { listingId: LISTING, checkIn: '2027-02-10', checkOut: '2027-02-05', guests: 2 }, { 'Idempotency-Key': 'negtest2-key-00007' }));
  report('8  guests=0', '400', await call('POST', '/marketplace/rental/bookings', t2, { listingId: LISTING, checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 0 }, { 'Idempotency-Key': 'negtest2-key-00008' }));
  report('9  guests=99 over max', '400/409/422', await call('POST', '/marketplace/rental/bookings', t2, { listingId: LISTING, checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 99 }, { 'Idempotency-Key': 'negtest2-key-00009' }));
  report('10 non-owner vendor-action', '403/404', await call('POST', `/marketplace/rental/bookings/${BK_CONFIRMED}/vendor-action`, t1, { action: 'accept' }));
  report('11 re-cancel cancelled', '409', await call('POST', `/marketplace/rental/bookings/${BK_CANCELLED}/customer-action`, t2, { action: 'cancel' }));
  report('12 customer cancel not-owned', '403/404', await call('POST', `/marketplace/rental/bookings/${BK_CONFIRMED}/customer-action`, t2, { action: 'cancel' }));

  // stale version: vendor cancels confirmed booking with wrong expectedVersion
  report('13 stale expectedVersion', '409', await call('POST', `/marketplace/rental/bookings/${BK_CONFIRMED}/vendor-action`, tv, { action: 'cancel', expectedVersion: 99 }));

  // idempotent replay
  const key = 'negtest2-replay-' + Date.now();
  const body = { listingId: LISTING, checkIn: '2027-03-01', checkOut: '2027-03-05', guests: 2 };
  const r1 = await call('POST', '/marketplace/rental/bookings', t2, body, { 'Idempotency-Key': key });
  const r2 = await call('POST', '/marketplace/rental/bookings', t2, body, { 'Idempotency-Key': key });
  const id1 = r1.json?.data?.id, id2 = r2.json?.data?.id;
  console.log(`${r1.status === 201 && r2.status === 201 && id1 === id2 ? 'PASS' : 'FAIL'} 14 idempotent replay: first=${r1.status} id=${id1}; replay=${r2.status} id=${id2}`);
  if (r1.status !== 201) console.log('   first-create error:', JSON.stringify(r1.json).slice(0, 300));

  // key reuse different body
  report('15 key reuse diff body', '409', await call('POST', '/marketplace/rental/bookings', t2, { ...body, guests: 3 }, { 'Idempotency-Key': key }));

  // missing idempotency key
  report('16 missing idempotency key', '400', await call('POST', '/marketplace/rental/bookings', t2, body));

  // inquiry participant isolation
  const inq = await call('GET', '/marketplace/rental/inquiries', t2);
  const items = inq.json?.data?.items ?? [];
  if (items.length > 0) {
    report('17 non-participant reads thread', '403/404', await call('GET', `/marketplace/rental/inquiries/${items[0].id}`, t1));
  } else {
    console.log('17 SKIP no inquiry threads for guest2');
  }

  // vendor inbox isolation: guest1 has no vendor listings -> empty inbox
  const r15 = await call('GET', '/marketplace/rental/bookings?role=vendor', t1);
  const cnt = (r15.json?.data?.items ?? []).length;
  console.log(`${r15.status === 200 && cnt === 0 ? 'PASS' : 'FAIL'} 18 non-vendor inbox empty: HTTP ${r15.status} count=${cnt}`);

  // vendor sees own inbox non-empty
  const rv = await call('GET', '/marketplace/rental/bookings?role=vendor', tv);
  const vcnt = (rv.json?.data?.items ?? []).length;
  console.log(`${rv.status === 200 && vcnt >= 2 ? 'PASS' : 'FAIL'} 19 vendor inbox populated: HTTP ${rv.status} count=${vcnt}`);

  // availability endpoint reflects confirmed booking locks (Dec 10 - Jan 9 confirmed)
  const av = await call('GET', `/marketplace/rental/listings/${LISTING}/availability?from=2026-12-01&to=2027-01-15`, t1);
  const nights = av.json?.data?.bookedNights ?? av.json?.data?.nights ?? [];
  console.log(`${av.status === 200 && nights.length >= 30 ? 'PASS' : 'FAIL'} 20 availability shows locked nights: HTTP ${av.status} nights=${nights.length} sample=${nights[0]}`);

  // the replay booking (id1) is now pending - clean it up via customer cancel to not block dates
  if (id1) {
    const cx = await call('POST', `/marketplace/rental/bookings/${id1}/customer-action`, t2, { action: 'cancel' });
    console.log(`cleanup: cancelled replay booking ${id1}: HTTP ${cx.status}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
