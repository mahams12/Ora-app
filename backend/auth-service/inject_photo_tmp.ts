process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID ??= 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
async function main() {
  if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
  const db = getFirestore();
  // Small but real JPEG (1x1 orange pixel) — same codec output shape as the app.
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQBAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhADEAAAAT//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAv/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8BP//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8BP//Z';
  // Find the partner by phone
  const snap = await db.collection('users').where('phone', '==', '+923003333333').get();
  if (snap.empty) {
    // try phoneNumber field variant
    const snap2 = await db.collection('users').where('phoneNumber', '==', '+923003333333').get();
    if (snap2.empty) { console.log('PARTNER NOT FOUND'); process.exit(1); }
    console.log('found via phoneNumber');
  }
  const doc = snap.empty ? null : snap.docs[0];
  if (!doc) { console.log('no doc'); process.exit(1); }
  const data = doc.data();
  const apps = (data.vendorApplications ?? {}) as Record<string, unknown>;
  const cargo = (apps.cargo ?? {}) as Record<string, unknown>;
  apps.cargo = { ...cargo, vehiclePhotoData: photo };
  await doc.ref.update({
    vendorApplications: apps,
    avatarData: photo,
    updatedAt: new Date().toISOString(),
  });
  console.log('photo injected for partner uid', doc.id, 'cargo keys:', Object.keys(apps.cargo as object).join(','));
}
main().then(() => process.exit(0)).catch((e) => { console.error('ERR', e.message); process.exit(1); });
