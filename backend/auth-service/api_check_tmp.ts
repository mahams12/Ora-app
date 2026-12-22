import * as admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
admin.initializeApp({ projectId: 'oraapp-a9be5' });
(async () => {
  const token = await admin.auth().createCustomToken('qLeN7vSTbxl4gusP9XiSRGdYAhqG');
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})});
  const { idToken } = await r.json() as any;
  for (const path of ['/v1/rides?as=driver&serviceType=move', '/v1/rides?as=driver', '/v1/rides/assigned']) {
    const res = await fetch('http://192.168.18.249:8080'+path, {headers:{Authorization:'Bearer '+idToken}});
    const body = await res.text();
    console.log('GET', path, '→', res.status, body.slice(0,400));
  }
  process.exit(0);
})();
