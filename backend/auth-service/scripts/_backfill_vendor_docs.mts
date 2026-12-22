process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const users = await db.collection('users').get();
let made = 0;
for (const u of users.docs) {
  const data = u.data();
  const cargo = (data.vendorApplications ?? {}).cargo;
  if (!cargo) continue;
  const vendorId = `${u.id}_logistics`;
  const vSnap = await db.collection('vendors').doc(vendorId).get();
  const nowIso = new Date().toISOString();
  const details = (cargo.details ?? {}) as Record<string, unknown>;
  const str = (k: string) => typeof details[k] === 'string' && details[k] ? (details[k] as string) : null;
  if (!vSnap.exists) {
    await db.collection('vendors').doc(vendorId).set({
      ownerUid: u.id,
      kind: 'logistics',
      status: typeof cargo.status === 'string' ? cargo.status : 'pending',
      displayName: typeof data.displayName === 'string' && data.displayName ? data.displayName : '—',
      businessName: str('businessName'),
      businessType: str('businessType'),
      businessAddress: str('businessAddress'),
      city: '—',
      onboardingSubmittedAt: typeof cargo.submittedAt === 'string' ? cargo.submittedAt : nowIso,
      applicationVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    made++;
  }
  const pSnap = await db.collection('vendorPrivate').doc(vendorId).get();
  if (!pSnap.exists) {
    await db.collection('vendorPrivate').doc(vendorId).set({
      vendorId,
      ownerUid: u.id,
      phone: str('contactNumber'),
      ...(cargo.documents ? { documents: cargo.documents } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }
  console.log(vendorId, vSnap.exists ? '(existed)' : 'created', '| status:', cargo.status);
}
console.log('created', made, 'vendor docs');
