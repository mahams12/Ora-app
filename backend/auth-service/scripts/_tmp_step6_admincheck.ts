import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const API = 'http://127.0.0.1:8080/v1';
if (!getApps().length) initializeApp({ credential: cert('./secrets/service-account.json') });
async function token(uid: string): Promise<string> {
  const custom = await getAuth().createCustomToken(uid);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  return ((await res.json()) as any).idToken;
}
async function main() {
  const t = await token('DZ6SBX0hu4Sbikn1wuPdUBdmGwd2');
  const list = await fetch(`${API}/admin/rental/bookings?limit=5`, { headers: { Authorization: `Bearer ${t}` } });
  const lj = (await list.json()) as any;
  console.log('list HTTP', list.status, '| stats:', JSON.stringify(lj.data?.stats));
  const items = lj.data?.items ?? [];
  for (const b of items.slice(0, 4)) console.log(' ', b.bookingId?.slice(0, 18), '|', b.status, '|', b.listingTitle?.slice(0, 30), '|', b.checkIn, '->', b.checkOut);
  const detail = await fetch(`${API}/admin/rental/bookings/rbk-19f0cbd8-1b8c-40dc-852d-2b1271d051e0`, { headers: { Authorization: `Bearer ${t}` } });
  const dj = (await detail.json()) as any;
  console.log('detail HTTP', detail.status, '| status:', dj.data?.status, '| history len:', dj.data?.statusHistory?.length, '| guest:', dj.data?.guestUid?.slice(0, 8), '| vendor:', dj.data?.vendorId?.slice(0, 14));
  // audit entry for the detail view
  const { getFirestore } = await import('firebase-admin/firestore');
  const db = getFirestore();
  const audit = await db.collection('adminAuditLogs').where('targetId', '==', 'rbk-19f0cbd8-1b8c-40dc-852d-2b1271d051e0').limit(3).get();
  for (const a of audit.docs) console.log('audit:', (a.data() as any).action, '| actor:', (a.data() as any).actorUid?.slice(0, 12));
}
main().catch((e) => { console.error(e); process.exit(1); });
