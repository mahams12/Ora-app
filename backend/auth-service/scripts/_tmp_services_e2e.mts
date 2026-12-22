import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
initializeApp({ projectId: 'ora-app-d8112' });
const auth = getAuth();
const db = getFirestore();

const API = 'http://localhost:8080/v1';
const IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let passed = 0, failed = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

async function tokenFor(uid: string): Promise<string> {
  const custom = await auth.createCustomToken(uid);
  const r = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }) },
  );
  const j = (await r.json()) as { idToken?: string };
  if (!j.idToken) throw new Error(`mint failed ${uid}`);
  return j.idToken;
}

let idem = 0;
async function api(token: string, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (method === 'POST') headers['Idempotency-Key'] = `svc-e2e-${Date.now()}-${idem++}`;
  const r = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

// Seed a services vendor with the two new categories approved.
const vendorUid = 'svc-vendor-events-1';
try { await auth.getUser(vendorUid); }
catch { await auth.createUser({ uid: vendorUid }); }
await db.doc(`users/${vendorUid}`).set(
  { phone: '+923009999001', displayName: 'Events Vendor', role: 'vendor' },
  { merge: true },
);
await db.doc(`vendors/${vendorUid}_service`).set({
  vendorId: `${vendorUid}_service`,
  uid: vendorUid,
  kind: 'service',
  status: 'approved',
  displayName: 'Events Vendor',
  approvedCategories: ['daily_life', 'automobile'],
  createdAt: new Date().toISOString(),
}, { merge: true });

const tok = await tokenFor(vendorUid);

// Catalogue sanity
const cat = await api(tok, 'GET', '/marketplace/services/catalogue');
check('catalogue 200', cat.status === 200, `got ${cat.status}`);
const cats = (cat.body?.data?.categories ?? []).map((c: { id: string }) => c.id);
check('events NOT in catalogue', !cats.includes('events'));
check('rent_a_car NOT in catalogue', !cats.includes('rent_a_car'));
check('daily_life in catalogue', cats.includes('daily_life'));

// Create a listing under events/catering
const ev = await api(tok, 'POST', '/marketplace/services/listings', {
  title: 'Wedding Car with Driver & Decor',
  subcategoryId: 'events_catering',
  description: 'Decorated Corolla/Mercedes with driver for shaadi, barat & events.',
  city: 'Lahore', area: 'Gulberg',
  lat: 31.52, lng: 74.34,
  contactNumber: '+923009999001',
  priceMinor: 800000,
  priceUnit: 'day',
  images: [IMG],
});
check('event-car listing create 201', ev.status === 201, `got ${ev.status} ${JSON.stringify(ev.body).slice(0, 200)}`);
check('listing echoes category', ev.body?.data?.categoryId === 'daily_life');

// Create a listing under rent_a_car/with_driver
const rc = await api(tok, 'POST', '/marketplace/services/listings', {
  title: 'Rent a Car — Civic with Driver',
  subcategoryId: 'tent_marquee',
  description: 'Car with driver for events, functions & group travel.',
  city: 'Lahore', area: 'DHA',
  lat: 31.47, lng: 74.4,
  contactNumber: '+923009999001',
  priceMinor: 600000,
  priceUnit: 'day',
  images: [IMG],
});
check('second listing create 201', rc.status === 201, `got ${rc.status} ${JSON.stringify(rc.body).slice(0, 200)}`);

// Bad subcategory under events must be rejected
const bad = await api(tok, 'POST', '/marketplace/services/listings', {
  title: 'Bad sub',
  subcategoryId: 'bogus_sub_xyz',
  description: 'wrong subcategory entirely',
  city: 'Lahore', lat: 31.5, lng: 74.3,
  contactNumber: '+923009999001',
  priceMinor: 1000, priceUnit: 'day', images: [IMG],
});
check('bogus subcategory rejected', bad.status === 400 || bad.status === 422, `got ${bad.status}`);

// Unapproved category still gated
const noCat = await api(tok, 'POST', '/marketplace/services/listings', {
  title: 'Plumber',
  subcategoryId: 'plumbing',
  description: 'not approved category',
  city: 'Lahore', lat: 31.5, lng: 74.3,
  contactNumber: '+923009999001',
  priceMinor: 1000, priceUnit: 'job', images: [IMG],
});
check('unapproved category blocked', noCat.status === 403, `got ${noCat.status}`);

// Draft → submit → active, then browse finds it
const evId = ev.body?.data?.listingId;
const rcId = rc.body?.data?.listingId;
const sub1 = await api(tok, 'POST', `/marketplace/services/listings/${evId}/submit`);
check('events listing submit', sub1.status === 200, `got ${sub1.status}`);
const sub2 = await api(tok, 'POST', `/marketplace/services/listings/${rcId}/submit`);
check('rent_a_car listing submit', sub2.status === 200, `got ${sub2.status}`);

// Browse by category returns the new listings
const browse = await api(tok, 'GET', '/marketplace/services/listings?categoryId=daily_life&city=Lahore');
const titles = (browse.body?.data?.items ?? []).map((l: { title: string }) => l.title);
check('browse daily_life finds listing', titles.includes('Wedding Car with Driver & Decor'), JSON.stringify(titles));

// The For Events card path: services search q=car
const search = await api(tok, 'GET', '/marketplace/services/listings?q=car&city=Lahore');
const searchTitles = (search.body?.data?.items ?? []).map((l: { title: string }) => l.title);
check('For Events card (q=car) finds car listings', searchTitles.length >= 2, JSON.stringify(searchTitles));

// ── Customer ↔ vendor inquiry cycle (the chat flow) ─────────────────────
const custUid = 'svc-customer-1';
try { await auth.getUser(custUid); }
catch { await auth.createUser({ uid: custUid }); }
await db.doc(`users/${custUid}`).set(
  { phone: '+923001112222', displayName: 'Test Customer', role: 'passenger' },
  { merge: true },
);
const custTok = await tokenFor(custUid);

// Customer sends inquiry on the rent_a_car listing
const inq = await api(custTok, 'POST', '/marketplace/services/inquiries', {
  listingId: rcId,
  body: 'Need a car with driver for 3 days — available this weekend?',
});
check('inquiry create 201', inq.status === 201, `got ${inq.status} ${JSON.stringify(inq.body).slice(0, 200)}`);
const threadId = inq.body?.data?.thread?.threadId;
check('thread id present', typeof threadId === 'string' && threadId.length > 5);

// Customer lists own inquiries
const myInqs = await api(custTok, 'GET', '/marketplace/services/inquiries?role=customer');
check('customer inquiry list', myInqs.status === 200 && (myInqs.body?.data?.items ?? []).length > 0);

// Vendor sees the inquiry in vendor inbox
const vInqs = await api(tok, 'GET', '/marketplace/services/inquiries?role=vendor');
const vThreads = (vInqs.body?.data?.items ?? []).map((t: { threadId: string }) => t.threadId);
check('vendor inbox has thread', vThreads.includes(threadId), JSON.stringify(vThreads));

// Vendor replies
const rep = await api(tok, 'POST', `/marketplace/services/inquiries/${threadId}/reply`, {
  body: 'Yes — Rs 6000/day, driver included. Share pickup location.',
});
check('vendor reply 201', rep.status === 201, `got ${rep.status} ${JSON.stringify(rep.body).slice(0, 200)}`);

// Customer reads thread — both messages present in order
const thread = await api(custTok, 'GET', `/marketplace/services/inquiries/${threadId}`);
const msgs = (thread.body?.data?.messages ?? []).map((m: { body: string }) => m.body);
check('customer reads 2 messages', msgs.length === 2, JSON.stringify(msgs));
check('msg order correct', msgs[0]?.includes('car with driver') && msgs[1]?.includes('Rs 6000'));

// Stranger cannot read the thread
const strangerUid = 'svc-stranger-1';
try { await auth.getUser(strangerUid); }
catch { await auth.createUser({ uid: strangerUid }); }
await db.doc(`users/${strangerUid}`).set(
  { phone: '+923003334444', displayName: 'Stranger', role: 'passenger' },
  { merge: true },
);
const strTok = await tokenFor(strangerUid);
const strRead = await api(strTok, 'GET', `/marketplace/services/inquiries/${threadId}`);
check('stranger blocked from thread', strRead.status === 403 || strRead.status === 404, `got ${strRead.status}`);

// Vendor-own-listings endpoint returns the new-category listings
const mine = await api(tok, 'GET', '/marketplace/services/mine');
const mineCats = (mine.body?.data?.items ?? []).map((l: { categoryId: string }) => l.categoryId);
check('vendor mine lists listings', mineCats.includes('daily_life'), JSON.stringify(mineCats));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
