/**
 * Ora Rental — cross-role acceptance harness (LOCAL EMULATOR ONLY).
 *
 * Forces emulator hosts to loopback before any import — cannot touch cloud.
 * Exercises vendor / customer / admin journeys + cross-role scenarios A–F
 * against a locally running emulator-backed backend (:8080 default).
 *
 *   npx tsx scripts/acceptance_rental_e2e.ts [baseUrl]
 */
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
process.env.FIREBASE_PROJECT_ID ??= 'ora-app-d8112';
process.env.FIREBASE_DATABASE_URL ??=
  'https://ora-app-d8112-default-rtdb.local-emulator.local';
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const BASE = process.argv[2] ?? 'http://127.0.0.1:8080';
const AUTH_EMU = 'http://127.0.0.1:9099';

interface Check {
  area: string;
  name: string;
  pass: boolean;
  detail?: string;
}
const checks: Check[] = [];
function record(area: string, name: string, pass: boolean, detail?: string) {
  checks.push({ area, name, pass, detail });
  if (!pass) console.log(`  ✗ [${area}] ${name}${detail ? ' — ' + detail : ''}`);
}

async function tokenForUid(uid: string): Promise<string> {
  const auth = getAuth();
  const custom = await auth.createCustomToken(uid);
  const r = await fetch(
    `${AUTH_EMU}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator-key`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const j = (await r.json()) as { idToken?: string; error?: { message?: string } };
  if (!j.idToken) throw new Error(`token exchange failed: ${j.error?.message}`);
  return j.idToken;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function api(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; idem?: string } = {},
): Promise<{ status: number; json: any }> {
  await sleep(120);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.idem) headers['Idempotency-Key'] = opts.idem;
  // PATCHes on rental listings charge the configured listing fee — the API
  // requires an Idempotency-Key so retries can't double-charge.
  if (!opts.idem && method === 'PATCH' && path.startsWith('/v1/marketplace/rental/listings/')) {
    headers['Idempotency-Key'] = idem();
  }
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: opts.body != null ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: r.status, json };
}

let seq = 0;
const idem = () => `acc-${Date.now()}-${seq++}`;

async function ensurePhoneUser(phone: string, name: string) {
  const auth = getAuth();
  try {
    return await auth.getUserByPhoneNumber(phone);
  } catch {
    return auth.createUser({ phoneNumber: phone, displayName: name });
  }
}

const tinyJpeg =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJC0nIi0xMzIvJys1MzlARDtBWSU7SElpWHhtT2lpTE6Zk5P/2wBDAQoLCw4NDhwQEBwnJyUnLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vLy8vL//AABEIAAKAAoMBIgACEQEDEQH/xAAXAAEBAQEAAAAAAAAAAAAAAAAAAQIH/8QAFxABAQEBAAAAAAAAAAAAAAAAAQARIv/aAAwDAQACEAMQAAAB9AxP/8QAGBAAAwEAAAAAAAAAAAAAAAAAARARAf/aAAgBAQABBQJ1/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQEBPwF//8QAFhAAAwAAAAAAAAAAAAAAAAAAAAER/9oACAECAAEFAh//2Q==';

async function main() {
  if (getApps().length === 0) initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
  const db = getFirestore();
  const run = `run${Date.now() % 100000}`;

  // ---- actors ------------------------------------------------------------
  const vendorU = await ensurePhoneUser(`+923107${String(Date.now() % 100000).padStart(5, '0')}`, 'Acc Vendor');
  const vendor2U = await ensurePhoneUser(`+923118${String(Date.now() % 100000).padStart(5, '0')}`, 'Acc Vendor Two');
  const customerU = await ensurePhoneUser(`+923129${String(Date.now() % 100000).padStart(5, '0')}`, 'Acc Customer');
  const vendorTok = await tokenForUid(vendorU.uid);
  const vendor2Tok = await tokenForUid(vendor2U.uid);
  const customerTok = await tokenForUid(customerU.uid);

  // register profiles (idempotent)
  for (const [tok, uid, name] of [[vendorTok, vendorU.uid, 'Acc Vendor'], [vendor2Tok, vendor2U.uid, 'Acc Vendor Two'], [customerTok, customerU.uid, 'Acc Customer']] as const) {
    const rr = await api('POST', '/v1/auth/register', { token: tok, idem: `register_${uid}`, body: { displayName: name } });
    record('vendor', `register profile (${name})`, rr.status === 200, `got ${rr.status}`);
  }

  // admin operator: email user + adminOperators doc direct (emulator-local)
  const authAdmin = getAuth();
  const adminEmail = `acc-admin-${run}@test.local`;
  let adminUid: string;
  try {
    adminUid = (await authAdmin.getUserByEmail(adminEmail)).uid;
  } catch {
    adminUid = (await authAdmin.createUser({ email: adminEmail, password: 'pass12345' })).uid;
  }
  const { ROLE_DEFAULT_PERMISSIONS } = await import('../src/admin/types');
  await db.collection('adminOperators').doc(adminUid).set({
    uid: adminUid,
    email: adminEmail,
    role: 'super_admin',
    status: 'active',
    displayName: 'Acceptance Admin',
    permissions: [...ROLE_DEFAULT_PERMISSIONS.super_admin],
    createdAt: new Date().toISOString(),
  }, { merge: true });
  const adminTok = await tokenForUid(adminUid);

  // real onboarding: POST /v1/vendors/onboarding, admin approves the application
  for (const [tok, uid] of [[vendorTok, vendorU.uid], [vendor2Tok, vendor2U.uid]] as const) {
    const vr = await api('POST', '/v1/vendors/onboarding', { token: tok, idem: idem(), body: {
      kind: 'rental',
      displayName: 'Acceptance Homes',
      city: 'Lahore',
      publicContactConsent: true,
      serviceAreas: ['Lahore'],
      private: { legalName: 'Acceptance Tester', cnicNumber: '35202-1234567-1' },
    } });
    record('vendor', 'vendor onboarding accepted', vr.status === 200 || vr.status === 201, `got ${vr.status}: ${JSON.stringify(vr.json).slice(0, 140)}`);
    const vid = `${uid}_rental`;
    const vd = (await api('GET', `/v1/admin/vendors/${vid}`, { token: adminTok })).json?.data;
    const appVer = vd?.applicationVersion ?? vd?.version ?? vd?.application?.version;
    const ar = await api('POST', `/v1/admin/vendors/applications/${vid}/approve`, { token: adminTok, body: { expectedApplicationVersion: appVer } });
    record('vendor', 'admin approves vendor application', ar.status === 200, `got ${ar.status}: ${JSON.stringify(ar.json).slice(0, 150)} (ver=${appVer})`);
  }

  console.log('actors ready');

  // ================= VENDOR SIDE =================
  // unauthenticated rejection
  let r = await api('GET', '/v1/marketplace/rental/mine');
  record('vendor', 'unauthenticated request rejected', r.status === 401, `got ${r.status}`);

  // create listing — missing required fields
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: {} });
  record('vendor', 'empty create rejected with validation error', r.status === 400, `got ${r.status}`);

  const datePlus = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const goodListing = {
    availableFrom: datePlus(1),
    availableTo: datePlus(31),
    contactNumber: '03001234567',
    title: `Acceptance house ${run}`,
    propertyType: 'houses',
    description: 'Acceptance-test listing with complete valid fields.',
    city: 'Lahore',
    area: 'Gulberg',
    priceMinor: 5000000,
    priceUnit: 'month',
    maxGuests: 5,
    bedrooms: 3,
    amenities: ['parking'],
    rules: [],
    images: [tinyJpeg],
    coverThumb: tinyJpeg,
  };
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: goodListing });
  const listingId = r.json?.data?.listingId;
  record('vendor', 'valid listing created (201)', r.status === 201 && !!listingId, `got ${r.status}: ${JSON.stringify(r.json).slice(0, 120)}`);
  const createdStatus = r.json?.data?.status;
  record('vendor', 'new listing starts as draft', createdStatus === 'draft', `got ${createdStatus}`);

  // create with 3 photos
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, title: `Multi-photo ${run}`, images: [tinyJpeg, tinyJpeg, tinyJpeg] } });
  const multiId = r.json?.data?.listingId;
  record('vendor', 'multi-photo listing created', r.status === 201 && (r.json?.data?.images?.length ?? 0) === 3, `got ${r.status} imgs=${r.json?.data?.images?.length}`);

  // oversized photo batch rejected (7 photos)
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, images: Array(7).fill(tinyJpeg) } });
  record('vendor', 'photos >6 rejected', r.status === 400, `got ${r.status}`);

  // invalid image data rejected
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, images: ['not-an-image'] } });
  record('vendor', 'invalid image data rejected', r.status === 400, `got ${r.status}`);

  // mine visibility
  r = await api('GET', '/v1/marketplace/rental/mine', { token: vendorTok });
  const mineCount = (r.json?.data?.items ?? r.json?.data?.listings ?? []).length;
  record('vendor', 'vendor sees own listings in mine', r.status === 200 && mineCount >= 2, `got ${r.status} count=${mineCount}`);

  // approve-once model: submit publishes straight to live — no admin review
  r = await api('POST', `/v1/marketplace/rental/listings/${listingId}/submit`, { token: vendorTok, body: {} });
  record('vendor', 'submit publishes listing directly to live', r.status === 200 && r.json?.data?.status === 'active', `got ${r.status}/${r.json?.data?.status}`);

  // edit (full-content patch incl. required fields)
  const cur = (await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok })).json?.data;
  const editBody = { ...goodListing, title: `Edited title ${run}`, expectedVersion: cur?.version };
  r = await api('PATCH', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok, body: editBody });
  record('vendor', 'vendor can edit own listing', r.status === 200 && r.json?.data?.title?.includes('Edited'), `got ${r.status}`);

  // ownership: vendor2 cannot edit vendor's listing
  r = await api('PATCH', `/v1/marketplace/rental/listings/${listingId}`, { token: vendor2Tok, body: { ...editBody, title: 'hostile takeover' } });
  record('vendor', 'other vendor edit rejected (Scenario E)', r.status === 403 || r.status === 404, `got ${r.status}`);

  // ownership: vendor2 cannot delete vendor's listing
  r = await api('DELETE', `/v1/marketplace/rental/listings/${listingId}`, { token: vendor2Tok });
  record('vendor', 'other vendor delete rejected', r.status === 403 || r.status === 404, `got ${r.status}`);

  // customer cannot create vendor listing (Scenario F)
  r = await api('POST', '/v1/marketplace/rental/listings', { token: customerTok, idem: idem(), body: goodListing });
  const customerCreateRejected = r.status === 403 || r.status === 400 || r.status === 404;
  record('vendor', 'customer create-listing rejected (Scenario F)', customerCreateRejected, `got ${r.status}`);

  // edit on a live listing applies immediately — no re-moderation
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok });
  record('vendor', 'edit applies without leaving live status', r.json?.data?.status === 'active' && r.json?.data?.title?.includes('Edited'), `status=${r.json?.data?.status} title=${r.json?.data?.title}`);
  r = await api('POST', `/v1/marketplace/rental/listings/${listingId}/submit`, { token: vendorTok, body: {} });
  record('vendor', 're-submit of a live listing conflicts', r.status === 409, `got ${r.status}`);

  console.log('vendor checks done');

  // ================= ADMIN moderation (approve-once model) =================
  // under approve-once, nothing ever sits in pending_review
  r = await api('GET', '/v1/admin/rental/listings?status=pending_review', { token: adminTok });
  const queueItems = r.json?.data?.items ?? r.json?.data?.listings ?? r.json?.data ?? [];
  const queueHasOurs = Array.isArray(queueItems) && queueItems.some((l: any) => l.listingId === listingId);
  record('admin', 'no per-listing review queue entry (approve-once)', r.status === 200 && !queueHasOurs, `got ${r.status} inQueue=${queueHasOurs}`);

  // admin can still inspect the live listing
  r = await api('GET', `/v1/admin/rental/listings/${listingId}`, { token: adminTok });
  record('admin', 'admin inspects live listing', r.status === 200, `got ${r.status}`);

  // vendor cannot call admin endpoints
  r = await api('GET', '/v1/admin/rental/listings', { token: vendorTok });
  record('admin', 'vendor blocked from admin endpoints', r.status === 403 || r.status === 401, `got ${r.status}`);

  // customer blocked too
  r = await api('GET', '/v1/admin/dashboard', { token: customerTok });
  record('admin', 'customer blocked from admin endpoints', r.status === 403 || r.status === 401, `got ${r.status}`);

  // multi-photo listing live for scenario B
  await api('POST', `/v1/marketplace/rental/listings/${multiId}/submit`, { token: vendorTok, body: {} });

  // Scenario D moderation path: admin suspends the live listing
  const admDetail0 = (await api('GET', `/v1/admin/rental/listings/${listingId}`, { token: adminTok })).json?.data;
  const admVer = admDetail0?.version ?? admDetail0?.listing?.version;
  r = await api('POST', `/v1/admin/rental/listings/${listingId}/suspend`, { token: adminTok, body: { reason: 'acceptance suspension test', expectedListingVersion: admVer } });
  record('admin', 'admin suspend succeeds', r.status === 200, `got ${r.status}: ${JSON.stringify(r.json).slice(0, 150)}`);

  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok });
  record('admin', 'vendor sees suspended status', r.json?.data?.status === 'suspended', `got ${r.json?.data?.status}`);
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('admin', 'suspended listing hidden from customer', r.status === 404 || r.status === 403, `got ${r.status}`);

  // audit log written — verified via emulator Firestore (no read API exists)
  const auditSnap = await db.collection('adminAuditLogs').get();
  const hasSuspendEntry = auditSnap.docs.some((d) => JSON.stringify(d.data()).includes(listingId));
  record('admin', 'audit log records moderation action', hasSuspendEntry, `entries=${auditSnap.size} found=${hasSuspendEntry}`);

  // reactivate restores the listing live
  const admSus = (await api('GET', `/v1/admin/rental/listings/${listingId}`, { token: adminTok })).json?.data;
  r = await api('POST', `/v1/admin/rental/listings/${listingId}/reactivate`, { token: adminTok, body: { expectedListingVersion: admSus?.version ?? admSus?.listing?.version } });
  record('admin', 'admin reactivate succeeds', r.status === 200, `got ${r.status}: ${JSON.stringify(r.json).slice(0, 150)}`);
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok });
  record('admin', 'reactivated listing active again', r.json?.data?.status === 'active', `got ${r.json?.data?.status}`);

  console.log('lifecycle checks done');

  // ================= CUSTOMER SIDE =================
  // browse — active listing discoverable (Scenario A discovery)
  r = await api('GET', '/v1/marketplace/rental/listings?limit=10', { token: customerTok });
  const browseList = r.json?.data?.items ?? r.json?.data?.listings ?? [];
  const found = Array.isArray(browseList) && browseList.some((l: any) => l.listingId === listingId);
  record('customer', 'browse shows active listing (Scenario A)', r.status === 200 && found, `got ${r.status} found=${found}`);
  const browseItem = Array.isArray(browseList) ? browseList.find((l: any) => l.listingId === listingId) : null;
  if (browseItem) {
    record('customer', 'browse card stripped of full images (perf)', !browseItem.images || browseItem.images.length === 0, `images=${browseItem.images?.length}`);
    record('customer', 'browse card carries coverThumb', typeof browseItem.coverThumb === 'string' && browseItem.coverThumb.startsWith('data:image'), `thumb=${typeof browseItem.coverThumb}`);
  }

  // search
  r = await api('GET', `/v1/marketplace/rental/listings?q=acceptance`, { token: customerTok });
  const searchList = r.json?.data?.items ?? r.json?.data?.listings ?? [];
  record('customer', 'search finds listing by title token', r.status === 200 && Array.isArray(searchList) && searchList.some((l: any) => l.listingId === listingId), `got ${r.status}`);

  // detail — full images + ownerPhone (consented)
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  const detail = r.json?.data;
  record('customer', 'detail returns full image set', r.status === 200 && (detail?.images?.length ?? 0) >= 1, `imgs=${detail?.images?.length}`);
  record('customer', 'detail exposes ownerPhone when consented', typeof detail?.ownerPhone === 'string' && detail.ownerPhone.length > 3, `phone=${detail?.ownerPhone}`);
  record('customer', 'detail exposes vendor display name', typeof detail?.vendorDisplayName === 'string' && (detail.vendorDisplayName?.length ?? 0) > 0, `name=${detail?.vendorDisplayName}`);

  // consent absent → no phone: vendor opts out via real endpoint
  const optOut = await api('PATCH', '/v1/vendors/rental', { token: vendorTok, body: { publicPhoneConsent: false } });
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('customer', 'consent absent hides ownerPhone', (r.json?.data?.ownerPhone ?? null) === null, `optOut=${optOut.status} phone=${r.json?.data?.ownerPhone}`);
  await api('PATCH', '/v1/vendors/rental', { token: vendorTok, body: { publicPhoneConsent: true } });

  // pending/unapproved listing must NOT be publicly visible
  const draftCreate = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, title: `Unapproved ${run}` } });
  const draftId = draftCreate.json?.data?.listingId;
  r = await api('GET', `/v1/marketplace/rental/listings/${draftId}`, { token: customerTok });
  record('customer', 'unapproved listing hidden from customer', r.status === 404 || r.status === 403, `got ${r.status}`);

  // browse pagination
  r = await api('GET', '/v1/marketplace/rental/listings?limit=1', { token: customerTok });
  const page1 = r.json?.data?.items ?? r.json?.data?.listings ?? [];
  const cursor = r.json?.data?.nextCursor;
  record('customer', 'pagination returns nextCursor at limit', r.status === 200 && typeof cursor === 'string', `cursor=${typeof cursor}`);
  if (cursor) {
    const r2 = await api('GET', `/v1/marketplace/rental/listings?limit=1&cursor=${encodeURIComponent(cursor)}`, { token: customerTok });
    const page2 = r2.json?.data?.items ?? r2.json?.data?.listings ?? [];
    const disjoint = page1[0]?.listingId !== page2[0]?.listingId;
    record('customer', 'cursor page 2 disjoint from page 1', r2.status === 200 && disjoint, `same=${!disjoint}`);
  }

  // ---- chat / inquiries (Scenario A core) ----
  r = await api('POST', '/v1/marketplace/rental/inquiries', { token: customerTok, idem: idem(), body: { listingId, body: 'Is this still available?' } });
  const threadId = r.json?.data?.threadId ?? r.json?.data?.thread?.threadId;
  record('customer', 'customer can open inquiry thread', r.status === 201 || r.status === 200, `got ${r.status}: ${JSON.stringify(r.json).slice(0, 150)}`);

  if (threadId) {
    // vendor sees thread in inbox
    r = await api('GET', '/v1/marketplace/rental/inquiries?role=vendor', { token: vendorTok });
    const threads = r.json?.data?.items ?? r.json?.data?.threads ?? [];
    const vendorSees = Array.isArray(threads) && threads.some((t: any) => t.threadId === threadId);
    record('customer', 'vendor inbox shows customer thread', r.status === 200 && vendorSees, `got ${r.status}`);

    // vendor replies
    r = await api('POST', `/v1/marketplace/rental/inquiries/${threadId}/messages`, { token: vendorTok, idem: idem(), body: { body: 'Yes, available. When would you like to visit?' } });
    record('customer', 'vendor can reply in thread', r.status === 200 || r.status === 201, `got ${r.status}`);

    // both see persistent messages
    r = await api('GET', `/v1/marketplace/rental/inquiries/${threadId}`, { token: customerTok });
    const msgs = r.json?.data?.messages ?? [];
    const bodies = msgs.map((m: any) => m.body);
    record('customer', 'conversation persistent for customer (both messages)', bodies.includes('Is this still available?') && bodies.some((b: string) => b.includes('Yes, available')), `msgs=${msgs.length}`);
    r = await api('GET', `/v1/marketplace/rental/inquiries/${threadId}`, { token: vendorTok });
    const vmsgs = r.json?.data?.messages ?? [];
    record('customer', 'conversation persistent for vendor', vmsgs.length === msgs.length && vmsgs.length >= 2, `vmsgs=${vmsgs.length}`);

    // stranger cannot read thread
    r = await api('GET', `/v1/marketplace/rental/inquiries/${threadId}`, { token: vendor2Tok });
    record('customer', 'third party cannot read thread', r.status === 403 || r.status === 404, `got ${r.status}`);
  } else {
    record('customer', 'inquiry thread id obtained', false, 'no threadId — chat untestable');
  }

  console.log('customer checks done');

  // ================= Scenario C: vendor update propagates =================
  const cur2 = (await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok })).json?.data;
  r = await api('PATCH', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok, body: { ...goodListing, title: `ScenarioC updated ${run}`, expectedVersion: cur2?.version } });
  const afterEditStatus = r.json?.data?.status;
  record('scenario', 'C: edit on live listing stays live (no re-moderation)', afterEditStatus === 'active', `status=${afterEditStatus}`);
  // admin sees the latest state immediately
  r = await api('GET', `/v1/admin/rental/listings/${listingId}`, { token: adminTok });
  const admView = r.json?.data;
  record('admin', 'admin sees the correct latest listing state', r.status === 200 && (admView?.title ?? admView?.listing?.title)?.includes('ScenarioC updated'), `title=${admView?.title ?? admView?.listing?.title}`);
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('scenario', 'C: customer sees updated information', r.json?.data?.title?.includes('ScenarioC updated') === true, `title=${r.json?.data?.title}`);

  // ================= Scenario B: multi-photo gallery data =================
  r = await api('GET', `/v1/marketplace/rental/listings/${multiId}`, { token: customerTok });
  record('scenario', 'B: multi-photo detail returns all 3 images', (r.json?.data?.images?.length ?? 0) === 3, `imgs=${r.json?.data?.images?.length}`);

  // ================= availability toggle =================
  r = await api('POST', `/v1/marketplace/rental/listings/${listingId}/availability`, { token: vendorTok, body: { available: false } });
  const availOk = r.status === 200;
  if (!availOk) {
    // maybe the toggle is a PATCH field — probe
    const rAlt = await api('PATCH', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok, body: { ...goodListing, available: false } });
    record('vendor', 'availability toggle exists', rAlt.status === 200, `post=${r.status} patch=${rAlt.status}`);
  } else {
    record('vendor', 'availability toggle exists', true);
  }
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('vendor', 'unavailable state visible but listing still public', r.status === 200 && r.json?.data?.available === false, `avail=${r.json?.data?.available} status=${r.status}`);
  await api('POST', `/v1/marketplace/rental/listings/${listingId}/availability`, { token: vendorTok, body: { available: true } });

  // ================= deletion =================
  const delCreate = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, title: `ToDelete ${run}` } });
  const delId = delCreate.json?.data?.listingId;
  r = await api('DELETE', `/v1/marketplace/rental/listings/${delId}`, { token: vendorTok });
  record('vendor', 'vendor can delete own listing', r.status === 200 || r.status === 204, `got ${r.status}`);
  r = await api('GET', `/v1/marketplace/rental/listings/${delId}`, { token: customerTok });
  record('vendor', 'deleted listing not publicly visible', r.status === 404 || r.status === 403, `got ${r.status}`);

  // ================= Validation hardening =================
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, title: `NoContact ${run}`, contactNumber: undefined } });
  record('vendor', 'missing contact number rejected', r.status === 400, `got ${r.status}`);
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, contactNumber: '12345' } });
  record('vendor', 'short contact number rejected', r.status === 400, `got ${r.status}`);
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, availableFrom: datePlus(31), availableTo: datePlus(1) } });
  record('vendor', 'reversed availability window rejected', r.status === 400, `got ${r.status}`);
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, availableFrom: datePlus(-5), availableTo: datePlus(5) } });
  record('vendor', 'past availability start rejected', r.status === 400, `got ${r.status}`);
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, availableFrom: undefined } });
  record('vendor', 'missing availability rejected', r.status === 400, `got ${r.status}`);
  r = await api('POST', '/v1/marketplace/rental/listings', { token: vendorTok, idem: idem(), body: { ...goodListing, images: [] } });
  record('vendor', 'photo-less listing rejected', r.status === 400, `got ${r.status}`);
  // detail exposes the contact number + availability to customers
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('customer', 'detail exposes listing contact number', r.json?.data?.contactNumber === '03001234567', `contact=${r.json?.data?.contactNumber}`);
  record('customer', 'detail exposes availability window', typeof r.json?.data?.availableFrom === 'string' && typeof r.json?.data?.availableTo === 'string', `from=${r.json?.data?.availableFrom}`);
  // browse must never leak contact numbers
  r = await api('GET', '/v1/marketplace/rental/listings?limit=10', { token: customerTok });
  record('customer', 'browse never carries contact numbers', !JSON.stringify(r.json).includes('03001234567'), 'contact leaked in browse');

  // pause/unpause
  r = await api('POST', `/v1/marketplace/rental/listings/${listingId}/pause`, { token: vendorTok, body: {} });
  record('vendor', 'pause works', r.status === 200 && r.json?.data?.status === 'paused', `got ${r.status}/${r.json?.data?.status}`);
  r = await api('GET', `/v1/marketplace/rental/listings/${listingId}`, { token: customerTok });
  record('vendor', 'paused listing hidden from customer', r.status === 404 || r.status === 403, `got ${r.status}`);
  r = await api('POST', `/v1/marketplace/rental/listings/${listingId}/unpause`, { token: vendorTok, body: {} });
  record('vendor', 'unpause restores active', r.status === 200 && r.json?.data?.status === 'active', `got ${r.status}/${r.json?.data?.status} ${JSON.stringify(r.json?.error ?? '').slice(0, 120)}`);

  // optimistic concurrency: stale version rejected
  r = await api('PATCH', `/v1/marketplace/rental/listings/${listingId}`, { token: vendorTok, body: { ...goodListing, expectedVersion: 0 } });
  record('vendor', 'stale expectedVersion rejected (concurrency guard)', r.status === 409 || r.status === 400, `got ${r.status} ${JSON.stringify(r.json?.error ?? '').slice(0, 140)}`);

  // catalogue endpoint
  r = await api('GET', '/v1/marketplace/catalogue', { token: customerTok });
  record('customer', 'catalogue endpoint serves categories', r.status === 200, `got ${r.status}`);

  // ================= SUMMARY =================
  const areas = [...new Set(checks.map((c) => c.area))];
  console.log('\n===== ACCEPTANCE SUMMARY =====');
  let totalPass = 0;
  for (const a of areas) {
    const ac = checks.filter((c) => c.area === a);
    const p = ac.filter((c) => c.pass).length;
    totalPass += p;
    console.log(`${a}: ${p}/${ac.length}`);
  }
  console.log(`TOTAL: ${totalPass}/${checks.length}`);
  const failures = checks.filter((c) => !c.pass);
  if (failures.length) {
    console.log('\nFAILURES:');
    for (const f of failures) console.log(`  [${f.area}] ${f.name} — ${f.detail ?? ''}`);
  }
}

main().catch((e) => {
  console.error('harness fatal:', e);
  process.exit(1);
});
