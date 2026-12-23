process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
const { initializeApp } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
initializeApp({ projectId: 'ora-app-d8112' });
const a = getAuth();
try { await a.getUser('wo-verify'); } catch { await a.createUser({ uid: 'wo-verify' }); }
const custom = await a.createCustomToken('wo-verify');
const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: custom, returnSecureToken: true }) });
const { idToken } = await r.json() as any;
for (const cat of ['zip','easy','breeze','premium','executive']) {
  const e = await fetch('http://localhost:8080/v1/pricing/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken }, body: JSON.stringify({ pickup: { lat: 31.47, lng: 74.27 }, destination: { lat: 31.52, lng: 74.35 }, category: cat, city: 'lahore', serviceType: 'ride' }) });
  const j = await e.json() as any;
  console.log(cat, e.status, j.data ? `Rs ${j.data.recommendedFareMinor/100} (${j.data.distanceKm?.toFixed?.(1)}km)` : JSON.stringify(j.error));
}
