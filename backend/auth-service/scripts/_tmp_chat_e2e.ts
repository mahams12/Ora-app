/**
 * End-to-end chat test against the running local stack:
 *   Firestore emulator (seed) → auth emulator (tokens) → backend :8080
 *   (inquiry create + reply) → RTDB emulator (projection + rules verify).
 *
 * Run: npx tsx scripts/_tmp_chat_e2e.ts
 */
import admin from 'firebase-admin';
import { randomUUID } from 'node:crypto';

const PROJECT = 'oraapp-a9be5';
const NS = `${PROJECT}-default-rtdb`;
const API = 'http://localhost:8080/v1';
const RTDB = 'http://localhost:9000';
const AUTH_EMU = 'http://localhost:9099/identitytoolkit.googleapis.com/v1';

const GUEST = `chat-guest-${Date.now()}`;
const OWNER = `chat-owner-${Date.now()}`;
const OUTSIDER = `chat-outsider-${Date.now()}`;
const LISTING = `listing-${Date.now()}`;

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
process.env.GOOGLE_CLOUD_PROJECT = PROJECT;

admin.initializeApp({
  projectId: PROJECT,
  databaseURL: `${RTDB}?ns=${NS}`,
});

let pass = 0;
let fail = 0;
function report(name: string, ok: boolean, detail = '') {
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function idToken(uid: string): Promise<string> {
  const custom = await admin.auth().createCustomToken(uid);
  const res = await fetch(
    `${AUTH_EMU}/accounts:signInWithCustomToken?key=fake`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const j = (await res.json()) as { idToken?: string };
  if (!j.idToken) throw new Error(`signIn failed for ${uid}`);
  return j.idToken;
}

async function api(
  method: string,
  path: string,
  token: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

async function rtdbRead(path: string, token: string | null) {
  const res = await fetch(
    `${RTDB}/${path}.json?ns=${NS}${token ? `&auth=${token}` : ''}`,
  );
  const text = await res.text();
  return { status: res.status, denied: res.status === 401 || text.includes('Permission denied'), data: text === 'null' ? null : JSON.parse(text) };
}

async function main() {
  // ── seed ──
  const fs = admin.firestore();
  await fs.doc(`users/${GUEST}`).set({ displayName: 'Chat Guest', role: 'passenger' });
  await fs.doc(`users/${OWNER}`).set({ displayName: 'Chat Owner', role: 'passenger' });
  await fs.doc(`vendors/${OWNER}_rental`).set({ status: 'approved', kind: 'rental', ownerUid: OWNER });
  await fs.doc(`rentalListings/${LISTING}`).set({
    listingId: LISTING,
    status: 'active',
    ownerUid: OWNER,
    vendorId: `${OWNER}_rental`,
    title: 'E2E Test Flat',
    city: 'Lahore',
    propertyType: 'apartment',
  });
  console.log('seeded users/vendor/listing');

  const guestTok = await idToken(GUEST);
  const ownerTok = await idToken(OWNER);
  const outTok = await idToken(OUTSIDER);

  // ── auth guard ──
  const noAuth = await api('POST', '/marketplace/rental/inquiries', '', { listingId: LISTING, body: 'hi' });
  report('inquiry create without token rejected', noAuth.status === 401, `status=${noAuth.status}`);

  // ── create inquiry (guest) ──
  const create = await api('POST', '/marketplace/rental/inquiries', guestTok,
    { listingId: LISTING, body: 'Is this available next week?' },
    { 'Idempotency-Key': randomUUID() });
  report('inquiry create 201', create.status === 201, `status=${create.status} ${JSON.stringify(create.body).slice(0, 200)}`);
  const threadId = create.body?.data?.thread?.threadId;
  if (!threadId) throw new Error('no threadId returned');

  // ── idempotent replay ──
  const key = randomUUID();
  const b = { listingId: LISTING, body: 'idempotent probe' };
  const r1 = await api('POST', '/marketplace/rental/inquiries', guestTok, b, { 'Idempotency-Key': key });
  const r2 = await api('POST', '/marketplace/rental/inquiries', guestTok, b, { 'Idempotency-Key': key });
  report('idempotent replay returns same thread', r2.body?.data?.thread?.threadId === r1.body?.data?.thread?.threadId && [200, 201].includes(r2.status));

  // ── authorization on thread read ──
  const tGuest = await api('GET', `/marketplace/rental/inquiries/${threadId}`, guestTok);
  const tOwner = await api('GET', `/marketplace/rental/inquiries/${threadId}`, ownerTok);
  const tOut = await api('GET', `/marketplace/rental/inquiries/${threadId}`, outTok);
  report('guest can read thread', tGuest.status === 200);
  report('owner can read thread', tOwner.status === 200);
  report('outsider cannot read thread', tOut.status === 403 || tOut.status === 404, `status=${tOut.status}`);

  // ── outsider cannot reply ──
  const outReply = await api('POST', `/marketplace/rental/inquiries/${threadId}/messages`, outTok, { body: 'intruder' });
  report('outsider reply rejected', outReply.status === 403 || outReply.status === 404, `status=${outReply.status}`);

  // ── owner reply ──
  const reply = await api('POST', `/marketplace/rental/inquiries/${threadId}/messages`, ownerTok, { body: 'Yes, it is!' });
  report('owner reply 201', reply.status === 201, `status=${reply.status} ${JSON.stringify(reply.body).slice(0, 160)}`);

  // ── RTDB projection + rules ──
  // Small settle delay — projection is awaited in-request but read-after-write anyway.
  const mGuest = await rtdbRead(`chatMessages/${threadId}`, guestTok);
  const mOwner = await rtdbRead(`chatMessages/${threadId}`, ownerTok);
  const mOut = await rtdbRead(`chatMessages/${threadId}`, outTok);
  const mAnon = await rtdbRead(`chatMessages/${threadId}`, null);
  report('RTDB: guest reads chatMessages', !mGuest.denied && mGuest.data != null, JSON.stringify(mGuest.data).slice(0, 120));
  report('RTDB: owner reads chatMessages', !mOwner.denied && mOwner.data != null);
  report('RTDB: outsider denied chatMessages', mOut.denied);
  report('RTDB: unauth denied chatMessages', mAnon.denied);

  const inboxOwner = await rtdbRead(`chatInbox/${OWNER}/${threadId}`, ownerTok);
  const inboxGuest = await rtdbRead(`chatInbox/${GUEST}/${threadId}`, guestTok);
  const inboxWrong = await rtdbRead(`chatInbox/${OWNER}`, guestTok);
  report('RTDB: owner inbox has guest-message nudge', !inboxOwner.denied && inboxOwner.data?.lastMessageBy === GUEST, JSON.stringify(inboxOwner.data).slice(0, 140));
  report('RTDB: guest inbox has owner-reply nudge', !inboxGuest.denied && inboxGuest.data?.lastMessageBy === OWNER, JSON.stringify(inboxGuest.data).slice(0, 140));
  report('RTDB: guest cannot read owner inbox', inboxWrong.denied);

  // message bodies actually mirrored
  const msgs = mGuest.data ? Object.values(mGuest.data) as Array<{ body: string }> : [];
  report('RTDB: both messages mirrored', msgs.some((m) => m.body === 'Is this available next week?') && msgs.some((m) => m.body === 'Yes, it is!'), `count=${msgs.length}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('E2E error:', e);
  process.exit(1);
});
