process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.FIREBASE_PROJECT_ID = 'oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const db = getFirestore();
const r = await db.collection('rides').doc('f1f08f4c-f044-4fdd-a745-d4c4a01dfee6').get();
console.log('ride exists:', r.exists);
if (r.exists) { const d=r.data() as any; console.log('state:', d.state, '| svc:', d.serviceType, '| cat:', d.category); }
const u = await db.collection('users').doc('0gxkFK0oVLwpXzuvw2dE7ThcAuSF').get();
console.log('passenger doc exists:', u.exists);
const cols = await db.listCollections();
console.log('collections:', cols.map(c=>c.id).join(', '));
