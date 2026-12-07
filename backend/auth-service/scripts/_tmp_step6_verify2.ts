import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const API = 'http://127.0.0.1:8080/v1';
const GUEST2 = '0B6XFIwLjAORws9WJPjOnclkyL62';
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

async function main() {
  const db = getFirestore();
  const t2 = await token(GUEST2);

  // find DHA listing (has maxGuests 8)
  const listings = await db.collection('rentalListings').where('status', '==', 'active').get();
  let dhaId = '';
  for (const d of listings.docs) {
    const l = d.data() as any;
    if (l.maxGuests != null) { dhaId = d.id; console.log(`DHA-ish listing: ${d.id} maxGuests=${l.maxGuests}`); }
  }

  // maxGuests enforcement on a capped listing
  if (dhaId) {
    const r = await call('POST', '/marketplace/rental/bookings', t2, { listingId: dhaId, checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 99 }, { 'Idempotency-Key': 'negtest3-cap-0000001' });
    console.log(`${r.status === 400 ? 'PASS' : 'FAIL'} maxGuests enforcement: HTTP ${r.status} ${r.json?.error?.code ?? ''} ${r.json?.error?.message ?? ''}`);
  }

  // cancel stray guests=99 booking on Gulberg from previous test
  const stray = await db.collection('rentalBookings').where('guestUid', '==', GUEST2).where('status', '==', 'requested').get();
  for (const d of stray.docs) {
    const cx = await call('POST', `/marketplace/rental/bookings/${d.id}/customer-action`, t2, { action: 'cancel' });
    console.log(`cleanup stray ${d.id}: HTTP ${cx.status} -> ${cx.json?.data?.status ?? cx.json?.error?.code}`);
  }

  // clean idempotent replay test (no active booking now)
  const key = 'negtest3-replay-' + Date.now();
  const body = { listingId: LISTING, checkIn: '2027-03-01', checkOut: '2027-03-05', guests: 2 };
  const r1 = await call('POST', '/marketplace/rental/bookings', t2, body, { 'Idempotency-Key': key });
  const r2 = await call('POST', '/marketplace/rental/bookings', t2, body, { 'Idempotency-Key': key });
  const id1 = r1.json?.data?.bookingId, id2 = r2.json?.data?.bookingId;
  console.log(`${r1.status === 201 && r2.status === 201 && id1 === id2 ? 'PASS' : 'FAIL'} idempotent replay: first=${r1.status} id=${id1} replay=${r2.status} id=${id2} same=${id1 === id2}`);

  // count bookings to prove no duplicate created
  const all = await db.collection('rentalBookings').where('guestUid', '==', GUEST2).get();
  const matching = all.docs.filter((d) => (d.data() as any).checkIn === '2027-03-01');
  console.log(`${matching.length === 1 ? 'PASS' : 'FAIL'} exactly one booking doc for replayed request: count=${matching.length}`);

  // availability endpoint with correct key
  const av = await call('GET', `/marketplace/rental/listings/${LISTING}/availability?from=2026-12-01&to=2027-01-15`, t2);
  const dates = av.json?.data?.bookedDates ?? [];
  console.log(`${av.status === 200 && dates.length >= 30 ? 'PASS' : 'FAIL'} availability bookedDates: HTTP ${av.status} count=${dates.length} first=${dates[0]} last=${dates[dates.length - 1]}`);

  // cleanup the replay booking
  if (id1) {
    const cx = await call('POST', `/marketplace/rental/bookings/${id1}/customer-action`, t2, { action: 'cancel' });
    console.log(`cleanup replay booking: HTTP ${cx.status} status=${cx.json?.data?.status}`);
  }

  // verify locks collection directly for confirmed booking
  const locks = await db.collection('rentalNightLocks').where('listingId', '==', LISTING).get();
  console.log(`firestore locks for Gulberg: ${locks.size} (expect 31 for confirmed Dec10->Jan10)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
