import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
const db = getFirestore(initializeApp({ projectId: 'ora-app-d8112' }));
const uid = 'HucKkEkPjLQl8zHcoPzit0V5I7Ah'; // Maham — device account
const now = new Date().toISOString();
await db.doc(`users/${uid}`).set({
  vendorApplications: { service: { status: 'approved', submittedAt: now, autoApproved: true } },
  updatedAt: now,
}, { merge: true });
await db.doc(`vendors/${uid}_service`).set({
  vendorId: `${uid}_service`,
  uid,
  kind: 'service',
  status: 'approved',
  displayName: 'Maham',
  approvedCategories: ['events', 'rent_a_car'],
  createdAt: now,
  updatedAt: now,
}, { merge: true });
console.log('done — Maham approved service vendor: events + rent_a_car');
