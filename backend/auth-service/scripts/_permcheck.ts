import admin from 'firebase-admin';
async function main() {
  admin.initializeApp({ projectId: 'ora-app-d8112' });
  const db = admin.firestore();
  const snap = await db.collection('adminOperators').where('email','==','qa-perm@ora.local').get();
  for (const d of snap.docs) {
    const o = d.data();
    console.log('uid:', d.id, '| role:', o.role, '| status:', o.status);
    console.log('permissions:', JSON.stringify(o.permissions));
  }
}
main();
