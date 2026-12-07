import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { GoogleAuth } from 'google-auth-library';
async function main() {
  if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
  const auth = new GoogleAuth({ keyFilename: './secrets/service-account.json', scopes: ['https://www.googleapis.com/auth/datastore', 'https://www.googleapis.com/auth/cloud-platform'] });
  const token = await auth.getAccessToken();
  const project = 'ora-app-d8112';
  const idx = (cg: string, fields: [string, string][]) => ({
    collectionGroup: cg,
    queryScope: 'COLLECTION',
    fields: fields.map(([fieldPath, order]) => ({ fieldPath, order })),
  });
  const wanted = [
    idx('rentalBookings', [['guestUid', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['vendorId', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['guestUid', 'ASCENDING'], ['listingId', 'ASCENDING'], ['status', 'ASCENDING']]),
    idx('rentalBookings', [['status', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['city', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['vendorId', 'ASCENDING'], ['status', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['guestUid', 'ASCENDING'], ['status', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalBookings', [['listingId', 'ASCENDING'], ['createdAt', 'DESCENDING']]),
    idx('rentalNightLocks', [['listingId', 'ASCENDING'], ['date', 'ASCENDING']]),
    idx('marketplaceInquiries', [['guestUid', 'ASCENDING'], ['lastMessageAt', 'DESCENDING']]),
    idx('marketplaceInquiries', [['ownerUid', 'ASCENDING'], ['lastMessageAt', 'DESCENDING']]),
    // inquiry thread dedupe (guest+listing lookup) + messages subcollection
    idx('marketplaceInquiries', [['guestUid', 'ASCENDING'], ['listingId', 'ASCENDING']]),
  ];
  for (const cg of ['rentalBookings', 'rentalNightLocks', 'marketplaceInquiries']) {
    const list = await fetch(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/${cg}/indexes`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const json = (await list.json()) as { indexes?: { fields: { fieldPath: string; order: string }[] }[] };
    const existing = new Set(
      (json.indexes ?? []).map((i) => i.fields.map((f) => `${f.fieldPath}:${f.order}`).join('|')),
    );
    for (const w of wanted.filter((x) => x.collectionGroup === cg)) {
      const key = w.fields.map((f) => `${f.fieldPath}:${f.order}`).join('|');
      if (existing.has(key)) { console.log('exists ', cg, key); continue; }
      const res = await fetch(
        `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/${cg}/indexes`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ queryScope: w.queryScope, fields: w.fields }),
        },
      );
      const out = (await res.json()) as { name?: string; error?: { message: string } };
      console.log(res.ok ? 'created' : 'FAILED ', cg, key, out.name ?? out.error?.message);
    }
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
