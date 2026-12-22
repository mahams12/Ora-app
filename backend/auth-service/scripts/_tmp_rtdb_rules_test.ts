/**
 * RTDB security-rules test harness (local emulator only).
 * Seeds access docs via Admin SDK (rules-bypassing), mints ID tokens via the
 * auth emulator, then exercises every rule path over REST as participant /
 * outsider / unauthenticated callers.
 *
 * Run: npx tsx scripts/_tmp_rtdb_rules_test.ts
 */
import admin from 'firebase-admin';

const NS = 'oraapp-a9be5-default-rtdb';
const RTDB = `http://localhost:9000`;
const AUTH_EMU = 'http://localhost:9099/identitytoolkit.googleapis.com/v1';
const RIDE = 'ride-rules-test-1';
const THREAD = 'thread-rules-test-1';
const PARTICIPANT = 'rules-participant-uid';
const OUTSIDER = 'rules-outsider-uid';

process.env.FIREBASE_DATABASE_EMULATOR_HOST = 'localhost:9000';
process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';
process.env.GOOGLE_CLOUD_PROJECT = 'oraapp-a9be5';

admin.initializeApp({
  projectId: 'oraapp-a9be5',
  databaseURL: `${RTDB}?ns=${NS}`,
});

async function seed() {
  const db = admin.database();
  await db.ref(`rideAccess/${RIDE}/${PARTICIPANT}`).set(true);
  await db.ref(`chatAccess/${THREAD}/${PARTICIPANT}`).set(true);
  await db.ref(`tripLocations/${RIDE}/latest`).set({
    lat: 31.5, lng: 74.3, ts: 1,
  });
  await db.ref(`chatMessages/${THREAD}/m1`).set({ body: 'hi', createdAtMs: 1 });
  await db.ref(`chatInbox/${PARTICIPANT}/inbox1`).set({ threadId: THREAD });
  await db.ref(`rideChats/${RIDE}/messages/m1`).set({ body: 'rc', createdAtMs: 1 });
  console.log('seeded access docs');
}

async function idToken(uid: string): Promise<string> {
  const custom = await admin.auth().createCustomToken(uid);
  const res = await fetch(
    `${AUTH_EMU}/accounts:signInWithCustomToken?key=fake-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
    },
  );
  const json = (await res.json()) as { idToken?: string; error?: unknown };
  if (!json.idToken) throw new Error(`signIn failed: ${JSON.stringify(json)}`);
  return json.idToken;
}

let pass = 0;
let fail = 0;

async function check(
  name: string,
  method: 'GET' | 'PUT',
  path: string,
  token: string | null,
  expectAllowed: boolean,
  body?: unknown,
) {
  const url = `${RTDB}/${path}.json?ns=${NS}${token ? `&auth=${token}` : ''}`;
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const denied = res.status === 401 || text.includes('Permission denied');
  const ok = denied !== expectAllowed;
  if (ok) pass++; else fail++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${name}: ${method} ${path} ` +
      `-> ${res.status} ${text.slice(0, 60).trim()} (expected ${expectAllowed ? 'allow' : 'deny'})`,
  );
}

async function main() {
  await seed();
  const pTok = await idToken(PARTICIPANT);
  const oTok = await idToken(OUTSIDER);

  // tripLocations: participants read, nobody writes
  await check('tripLocations participant read', 'GET', `tripLocations/${RIDE}`, pTok, true);
  await check('tripLocations outsider read', 'GET', `tripLocations/${RIDE}`, oTok, false);
  await check('tripLocations unauth read', 'GET', `tripLocations/${RIDE}`, null, false);
  await check('tripLocations participant write', 'PUT', `tripLocations/${RIDE}/latest`, pTok, false, { lat: 1 });

  // rideAccess itself: never client-readable/writable
  await check('rideAccess participant read', 'GET', `rideAccess/${RIDE}`, pTok, false);
  await check('rideAccess participant write', 'PUT', `rideAccess/${RIDE}/${OUTSIDER}`, pTok, false, true);

  // rideChats: participants read+write
  await check('rideChats participant read', 'GET', `rideChats/${RIDE}`, pTok, true);
  await check('rideChats participant write', 'PUT', `rideChats/${RIDE}/messages/m2`, pTok, true, { body: 'x', createdAtMs: 2 });
  await check('rideChats outsider read', 'GET', `rideChats/${RIDE}`, oTok, false);
  await check('rideChats outsider write', 'PUT', `rideChats/${RIDE}/messages/m3`, oTok, false, { body: 'x' });
  await check('rideChats unauth read', 'GET', `rideChats/${RIDE}`, null, false);

  // chatMessages: read via chatAccess, never client-writable
  await check('chatMessages participant read', 'GET', `chatMessages/${THREAD}`, pTok, true);
  await check('chatMessages outsider read', 'GET', `chatMessages/${THREAD}`, oTok, false);
  await check('chatMessages unauth read', 'GET', `chatMessages/${THREAD}`, null, false);
  await check('chatMessages participant write', 'PUT', `chatMessages/${THREAD}/m2`, pTok, false, { body: 'x' });
  await check('chatAccess participant read', 'GET', `chatAccess/${THREAD}`, pTok, false);
  await check('chatAccess participant write', 'PUT', `chatAccess/${THREAD}/${OUTSIDER}`, pTok, false, true);

  // chatInbox: owner-only read, never writable
  await check('chatInbox owner read', 'GET', `chatInbox/${PARTICIPANT}`, pTok, true);
  await check('chatInbox other-user read', 'GET', `chatInbox/${PARTICIPANT}`, oTok, false);
  await check('chatInbox owner write', 'PUT', `chatInbox/${PARTICIPANT}/x`, pTok, false, { a: 1 });
  await check('chatInbox unauth read', 'GET', `chatInbox/${PARTICIPANT}`, null, false);

  // geoPresence / locationStreams: fully closed
  await check('geoPresence read', 'GET', 'geoPresence', pTok, false);
  await check('locationStreams write', 'PUT', 'locationStreams/s1', pTok, false, { a: 1 });

  // Root and unknown paths
  await check('root read', 'GET', '', pTok, false);
  await check('unknown path write', 'PUT', 'someNewPath/x', pTok, false, { a: 1 });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
