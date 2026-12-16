import admin from 'firebase-admin';
async function main() {
  admin.initializeApp({ projectId: 'ora-app-d8112' });
  const r = await admin.auth().listUsers(20);
  console.log('auth users:', r.users.length);
  for (const u of r.users) console.log(' -', u.uid, u.email, u.disabled ? '(disabled)' : '');
  const ops = await admin.firestore().collection('adminOperators').get();
  console.log('operators:', ops.size);
  for (const d of ops.docs) console.log(' -', d.id, d.data().email, d.data().role, d.data().status);
}
main();
