import admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.GOOGLE_CLOUD_PROJECT = 'oraapp-a9be5';
admin.initializeApp({ projectId: 'oraapp-a9be5' });

const PASSENGER = 'pD4rKp3ewTkahrl0f9BOFJtDHwyf';
const OWNER = 'svc-owner-demo';
const LISTING = 'svc-listing-demo';

async function idToken(uid: string) {
  const custom = await admin.auth().createCustomToken(uid);
  const res = await fetch(
    'http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }) });
  return ((await res.json()) as { idToken: string }).idToken;
}

async function main() {
  const fs = admin.firestore();
  await fs.doc(`users/${OWNER}`).set({ displayName: 'AC Pro Services', role: 'passenger' });
  await fs.doc(`vendors/${OWNER}_service`).set({
    status: 'approved', kind: 'service', ownerUid: OWNER,
    displayName: 'AC Pro Services',
  });
  await fs.doc(`serviceListings/${LISTING}`).set({
    listingId: LISTING, status: 'active', ownerUid: OWNER,
    vendorId: `${OWNER}_service`, title: 'AC installation',
    city: 'Lahore', categoryId: 'home-repair', subcategoryId: 'ac-services',
    priceMinor: 250000, ratingAvg: 4.5, createdAt: new Date().toISOString(),
  });
  const tok = await idToken(PASSENGER);
  const res = await fetch('http://localhost:8080/v1/marketplace/services/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`,
      'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify({ listingId: LISTING, body: 'Hi, I need AC installation this week. Available?' }),
  });
  const j = await res.json() as any;
  console.log(res.status, JSON.stringify(j).slice(0, 300));
}
main();
