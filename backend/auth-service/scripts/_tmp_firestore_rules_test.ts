/**
 * Firestore security-rules test harness (local emulator only).
 * Seeds docs via Admin SDK (rules-bypassing), mints ID tokens via the auth
 * emulator, then exercises the rules over REST as owner / outsider /
 * unauthenticated callers.
 *
 * Run: npx tsx scripts/_tmp_firestore_rules_test.ts
 */
import admin from 'firebase-admin';

const PROJECT = 'oraapp-a9be5';
const FS = `http://localhost:8181/v1/projects/${PROJECT}/databases/(default)/documents`;
const AUTH_EMU = 'http://localhost:9099/identitytoolkit.googleapis.com/v1';
const ME = 'rules-me-uid';
const OTHER = 'rules-other-uid';

process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';
process.env.GOOGLE_CLOUD_PROJECT = PROJECT;

admin.initializeApp({ projectId: PROJECT });

function toDoc(fields: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = typeof v === 'string' ? { stringValue: v } : { integerValue: v };
  }
  return { fields: out };
}

async function seed() {
  const db = admin.firestore();
  await db.doc(`users/${ME}`).set({ displayName: 'me', role: 'passenger' });
  await db.doc(`users/${OTHER}`).set({ displayName: 'other', role: 'passenger' });
  await db.doc('savedPlaces/place-mine').set({ ownerUid: ME, label: 'home' });
  await db.doc('savedPlaces/place-theirs').set({ ownerUid: OTHER, label: 'work' });
  await db.doc('rides/ride-1').set({ passengerId: ME, state: 'SEARCHING' });
  await db.doc('pricingRules/rule-1').set({ category: 'easy' });
  console.log('seeded');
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
  method: 'GET' | 'PATCH' | 'POST' | 'DELETE',
  path: string,
  token: string | null,
  expectAllowed: boolean,
  body?: unknown,
) {
  const res = await fetch(`${FS}/${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const denied = res.status === 401 || res.status === 403 || text.includes('PERMISSION_DENIED');
  const ok = denied !== expectAllowed;
  if (ok) pass++; else fail++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${name}: ${method} ${path} -> ${res.status} ` +
      `(expected ${expectAllowed ? 'allow' : 'deny'})`,
  );
}

async function main() {
  await seed();
  const meTok = await idToken(ME);
  const otherTok = await idToken(OTHER);

  // users/{uid}: owner read only, never writable
  await check('users self read', 'GET', `users/${ME}`, meTok, true);
  await check('users other read', 'GET', `users/${ME}`, otherTok, false);
  await check('users unauth read', 'GET', `users/${ME}`, null, false);
  await check('users self write', 'PATCH', `users/${ME}`, meTok, false, toDoc({ role: 'admin' }));
  await check('users create', 'POST', `users?documentId=newuid`, meTok, false, toDoc({ ownerUid: ME }));

  // savedPlaces: owner-only CRUD
  await check('savedPlaces owner read', 'GET', 'savedPlaces/place-mine', meTok, true);
  await check('savedPlaces outsider read', 'GET', 'savedPlaces/place-mine', otherTok, false);
  await check('savedPlaces unauth read', 'GET', 'savedPlaces/place-mine', null, false);
  await check('savedPlaces owner create', 'POST', 'savedPlaces?documentId=place-new', meTok, true, toDoc({ ownerUid: ME, label: 'gym' }));
  await check('savedPlaces create spoofed owner', 'POST', 'savedPlaces?documentId=place-evil', meTok, false, toDoc({ ownerUid: OTHER, label: 'x' }));
  await check('savedPlaces outsider create', 'POST', 'savedPlaces?documentId=place-x', null, false, toDoc({ ownerUid: OTHER }));
  await check('savedPlaces owner update', 'PATCH', 'savedPlaces/place-mine', meTok, true, toDoc({ ownerUid: ME, label: 'renamed' }));
  await check('savedPlaces ownership transfer', 'PATCH', 'savedPlaces/place-mine', meTok, false, toDoc({ ownerUid: OTHER, label: 'stolen' }));
  await check('savedPlaces outsider update', 'PATCH', 'savedPlaces/place-mine', otherTok, false, toDoc({ ownerUid: ME, label: 'hax' }));
  await check('savedPlaces owner delete', 'DELETE', 'savedPlaces/place-mine', meTok, true);
  await check('savedPlaces outsider delete', 'DELETE', 'savedPlaces/place-theirs', meTok, false);
  await check('savedPlaces outsider doc read', 'GET', 'savedPlaces/place-theirs', meTok, false);

  // server-owned collections: deny all client access
  for (const col of ['rides', 'rideOffers', 'drivers', 'pricingRules', 'users', 'outboxEvents', 'walletLedgerEntries', 'serviceListings', 'rentalListings', 'vendors']) {
    await check(`${col} authed read denied`, 'GET', `${col}/any-doc`, meTok, false);
  }
  await check('rides authed list denied', 'GET', 'rides', meTok, false);
  await check('rides write denied', 'POST', 'rides?documentId=r-x', meTok, false, toDoc({ passengerId: ME }));

  // unknown top-level collection: default deny
  await check('unknown collection read', 'GET', 'brandNewCollection/doc', meTok, false);
  await check('unknown collection write', 'POST', 'brandNewCollection?documentId=x', meTok, false, toDoc({ a: '1' }));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
