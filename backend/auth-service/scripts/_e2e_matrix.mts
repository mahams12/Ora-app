// E2E verification driver — hits the REAL emulator backend over HTTP,
// exactly as the Android apps do. Read-only w.r.t. production code.
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8181';
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

if (!getApps().length) initializeApp({ projectId: 'oraapp-a9be5' });
const auth = getAuth();
const db = getFirestore();
const API = 'http://localhost:8080/v1';

const PASSES = Array.from({length:16},(_,i)=> i===0?'e2e-passenger':`e2e-pass-${i+1}`);
const UIDS = [...PASSES,
  'e2e-p-bike','e2e-p-3w','e2e-p-pickup','e2e-p-van',
  'e2e-p-truck','e2e-p-trailer','e2e-p-spec','e2e-p-freight','e2e-driver',
  'e2e-p-nocap'];
const tokens = new Map<string,string>();
for (const uid of UIDS) {
  const custom = await auth.createCustomToken(uid);
  const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({token: custom, returnSecureToken:true}),
  });
  const j = await res.json() as any;
  if (!j.idToken) { console.error('token fail', uid, j); process.exit(1); }
  tokens.set(uid, j.idToken);
}
const T = (uid:string) => ({ Authorization:`Bearer ${tokens.get(uid)}` });

let pass=0, fail=0;
const results: string[] = [];
function check(name:string, cond:boolean, detail='') {
  if (cond) { pass++; results.push(`PASS ${name} ${detail}`); }
  else { fail++; results.push(`FAIL ${name} ${detail}`); }
}
async function api(method:string, path:string, uid:string, body?:unknown, idem?:string) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type':'application/json', ...T(uid),
      ...(idem ? {'Idempotency-Key': idem} : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json:any = null; try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}
const idem = (s:string) => `e2e-${Date.now()}-${Math.random().toString(36).slice(2,10)}-${s}`;

const PICKUP = { lat:31.47, lng:74.27, address:'Izmir Town, Lahore' };
const DEST = { lat:31.53, lng:74.35, address:'Paragon City, Lahore' };
function cargo(weightKg:number) {
  return { shipmentType:'intracity', cargoType:'furniture', weightKg,
    packageCount:1, dimensionsCm:{lengthCm:100,widthCm:60,heightCm:80},
    description:'E2E cargo', senderName:'S', senderPhone:'+923001111111',
    receiverName:'R', receiverPhone:'+923009999999',
    deliveryTime:{preference:'within_12h'}, photos:[] };
}

// ── 1. Pricing estimates for all 6 matrix categories (+ legacy) ──
const CATS = ['bikes','three_wheeler','pickups','vans','trucks','trailers'] as const;
const est = new Map<string, any>();
let estIdx = 0;
for (const cat of CATS) {
  const r = await api('POST','/pricing/estimate',PASSES[estIdx++],
    { pickup:PICKUP, destination:DEST, category:cat, city:'lahore', serviceType:'move' },
    idem(`est-${cat}`));
  check(`estimate ${cat}`, r.status===200 && !!r.body?.data?.pricingSnapshotId,
    `status=${r.status} cat=${r.body?.data?.category}`);
  if (r.status===200) est.set(cat, r.body.data);
}

// ── 2. Request creation for all 6 categories ──
const rides = new Map<string,string>();
const ridePassenger = new Map<string,string>();
let pi = 0;
for (const cat of CATS) {
  const e = est.get(cat);
  if (!e) continue;
  const pu = PASSES[pi++];
  const r = await api('POST','/rides',pu,
    { serviceType:'move', category:cat, city:'lahore',
      pickup:PICKUP, destination:DEST, cargo:cargo(100),
      passengerOfferMinor: e.recommendedFareMinor,
      pricingSnapshotId: e.pricingSnapshotId, paymentMethod:'CASH' },
    idem(`ride-${cat}`));
  const rid = r.body?.data?.rideId ?? r.body?.data?.ride?.rideId;
  check(`create ${cat}`, r.status===201 && !!rid, `status=${r.status} ${JSON.stringify(r.body?.error??'')}`);
  if (rid) { rides.set(cat, rid); ridePassenger.set(rid, pu); }
}
// legacy category still accepted
{
  const rEst = await api('POST','/pricing/estimate',PASSES[estIdx++],
    { pickup:PICKUP, destination:DEST, category:'move_truck', city:'lahore', serviceType:'move' },
    idem('est-legacy'));
  const r = await api('POST','/rides',PASSES[pi++],
    { serviceType:'move', category:'move_truck', city:'lahore',
      pickup:PICKUP, destination:DEST, cargo:cargo(100),
      passengerOfferMinor: rEst.body?.data?.recommendedFareMinor ?? 471000,
      pricingSnapshotId: rEst.body?.data?.pricingSnapshotId,
      paymentMethod:'CASH' }, idem('ride-legacy'));
  check('create legacy move_truck', r.status===201, `status=${r.status}`);
  const rid = r.body?.data?.rideId ?? r.body?.data?.ride?.rideId;
  if (rid) rides.set('move_truck', rid);
}
// invalid category rejected
{
  const r = await api('POST','/rides','e2e-passenger',
    { serviceType:'move', category:'spaceship', city:'lahore',
      pickup:PICKUP, destination:DEST, cargo:cargo(100),
      passengerOfferMinor: 100000, pricingSnapshotId: 'x', paymentMethod:'CASH' },
    idem('ride-badcat'));
  check('reject unknown category', r.status===400 || r.status===422, `status=${r.status}`);
}

// ── 3. Open-request visibility per partner class ──
const EXPECTED: Record<string, string[]> = {
  'e2e-p-bike':    ['bikes','three_wheeler'],
  'e2e-p-3w':      ['bikes','three_wheeler'],
  'e2e-p-pickup':  ['pickups','three_wheeler'],
  'e2e-p-van':     ['vans','pickups'],
  'e2e-p-truck':   ['trucks','vans','pickups'],
  'e2e-p-trailer': ['trailers','trucks','vans','pickups'],
  'e2e-p-spec':    ['specialized'],
  'e2e-p-freight': ['freight'],
};
const CAT_OF_RIDE = new Map<string,string>();
for (const [cat,rid] of rides) CAT_OF_RIDE.set(rid, cat);
for (const [uid, allowed] of Object.entries(EXPECTED)) {
  const r = await api('GET','/rides/open?serviceType=move', uid);
  const ids: string[] = (r.body?.data?.rides ?? []).map((x:any)=>x.rideId);
  const seen = [...new Set(ids.map(id=>CAT_OF_RIDE.get(id)).filter(Boolean))];
  const want = allowed.filter(c=>rides.has(c));
  const missing = want.filter(c=>!seen.includes(c));
  const extra = seen.filter(c=>!want.includes(c) && c!=='move_truck');
  check(`visibility ${uid}`, r.status===200 && missing.length===0 && extra.length===0,
    `seen=${seen.join(',')} missing=${missing} extra=${extra}`);
}

// ── 4. Offer submission: wrong partner rejected, right partner accepted ──
async function offer(uid:string, rideId:string, amountMinor:number, tag:string, type='PASSENGER_PRICE_ACCEPTED') {
  return api('POST', `/rides/${rideId}/offers`, uid,
    { type, amountMinor, expectedRequestVersion:1 },
    idem(`offer-${tag}`));
}
async function select(passengerUid:string, rideId:string, offerId:string, tag:string) {
  return api('POST', `/rides/${rideId}/offers/${offerId}/select`, passengerUid, {}, idem(`sel-${tag}`));
}

// wrong partner: bike partner on 'vans' request
{
  const rid = rides.get('vans')!;
  const r = await offer('e2e-p-bike', rid, est.get('vans')?.recommendedFareMinor ?? 200000, 'wrong-van');
  check('bike partner rejected on vans', r.status===422 &&
    (r.body?.error?.code ?? r.body?.code)==='DRIVER_VEHICLE_MISMATCH',
    `status=${r.status} code=${r.body?.error?.code}`);
}
// right partner offers + passenger accepts on 'bikes'
{
  const rid = rides.get('bikes')!;
  const o = await offer('e2e-p-bike', rid, est.get('bikes')?.recommendedFareMinor ?? 200000, 'bike-ok');
  check('bike partner offer on bikes', o.status===201, `status=${o.status} ${JSON.stringify(o.body?.error??'')}`);
  const oid = o.body?.data?.offerId ?? o.body?.data?.offer?.offerId;
  const s = await select(ridePassenger.get(rid)!, rid, oid, 'bike-sel');
  check('passenger selects bike offer', s.status===200 || s.status===201, `status=${s.status}`);
  const rd = await api('GET', `/rides/${rid}`, ridePassenger.get(rid)!);
  check('ride assigned', rd.body?.data?.state==='DRIVER_ASSIGNED' ||
    rd.body?.data?.ride?.state==='DRIVER_ASSIGNED', `state=${rd.body?.data?.state ?? rd.body?.data?.ride?.state}`);
}

// ── 5. Capacity: vans request at 5000kg — van(3000) rejects, truck(10000) accepts ──
{
  const e = est.get('vans');
  const r = await api('POST','/rides',PASSES[pi++],
    { serviceType:'move', category:'vans', city:'lahore',
      pickup:PICKUP, destination:DEST, cargo:cargo(5000),
      passengerOfferMinor: e.recommendedFareMinor,
      pricingSnapshotId: e.pricingSnapshotId, paymentMethod:'CASH' },
    idem('ride-heavy'));
  const rid = r.body?.data?.rideId ?? r.body?.data?.ride?.rideId;
  check('create heavy vans request', r.status===201, `status=${r.status}`);
  const ov = await offer('e2e-p-van', rid, est.get('vans')?.recommendedFareMinor ?? 200000, 'heavy-van');
  check('van partner capacity reject', ov.status===422 &&
    (ov.body?.error?.code ?? ov.body?.code)==='CAPACITY_EXCEEDED',
    `status=${ov.status} code=${ov.body?.error?.code}`);
  const ot = await offer('e2e-p-truck', rid, est.get('vans')?.recommendedFareMinor ?? 200000, 'heavy-truck');
  check('truck partner capacity accept', ot.status===201, `status=${ot.status} ${JSON.stringify(ot.body?.error??'')}`);
}

// ── 6. Trailer 4-job limit + release ──
{
  const e = est.get('trailers');
  const trailerRides: string[] = [];
  for (let i=0;i<5;i++) {
    const r = await api('POST','/rides',PASSES[pi++],
      { serviceType:'move', category:'trailers', city:'lahore',
        pickup:PICKUP, destination:DEST, cargo:cargo(100),
        passengerOfferMinor: e.recommendedFareMinor,
        pricingSnapshotId: e.pricingSnapshotId, paymentMethod:'CASH' },
      idem(`ride-tr-${i}`));
    const rid = r.body?.data?.rideId ?? r.body?.data?.ride?.rideId;
    if (rid) { trailerRides.push(rid); ridePassenger.set(rid, PASSES[pi-1]); }
  }
  check('5 trailer requests created', trailerRides.length===5, `n=${trailerRides.length}`);
  const offerIds: string[] = [];
  for (const rid of trailerRides) {
    const o = await offer('e2e-p-trailer', rid, est.get('trailers')?.recommendedFareMinor ?? 200000, `tr-${rid.slice(0,8)}`);
    const oid = o.body?.data?.offerId ?? o.body?.data?.offer?.offerId;
    if (o.status===201 && oid) offerIds.push(oid);
    else results.push(`INFO trailer offer ${rid.slice(0,8)} status=${o.status} ${JSON.stringify(o.body?.error??'')}`);
  }
  check('trailer offers accepted', offerIds.length===5, `n=${offerIds.length}`);
  // select one by one; 5th must hit JOB_LIMIT_REACHED (cap=4)
  let assigned=0, limited=0;
  for (let i=0;i<trailerRides.length;i++) {
    const rid = trailerRides[i];
    const oid = offerIds[i];
    const s = await select(ridePassenger.get(rid)!, rid, oid, `tr-sel-${i}`);
    if (s.status===200 || s.status===201) assigned++;
    else if ((s.body?.error?.code ?? s.body?.code)==='JOB_LIMIT_REACHED') limited++;
    else results.push(`INFO trailer select ${i} status=${s.status} ${JSON.stringify(s.body?.error??s.body)}`);
  }
  check('trailer cap: exactly 4 assigned', assigned===4, `assigned=${assigned}`);
  check('trailer cap: 5th JOB_LIMIT_REACHED', limited===1, `limited=${limited}`);
  // release: drive one assigned ride to terminal via API progression
  const assignedRide = trailerRides[0];
  for (const step of ['en-route','arrive','start','complete']) {
    const r = await api('POST', `/rides/${assignedRide}/${step}`, 'e2e-p-trailer', {}, idem(`tr-${step}-${assignedRide.slice(0,6)}`));
    results.push(`INFO progression ${step} status=${r.status} ${r.body?.error?.code ?? ''}`);
  }
  const st = await api('GET', `/rides/${assignedRide}`, ridePassenger.get(assignedRide)!);
  const state = st.body?.data?.state ?? st.body?.data?.ride?.state;
  results.push(`INFO ride state after progression: ${state}`);
  // retry the limited select
  const rid5 = trailerRides[4], oid5 = offerIds[4];
  const s5 = await select(ridePassenger.get(rid5)!, rid5, oid5, 'tr-sel-retry');
  check('slot released → 5th select succeeds', s5.status===200 || s5.status===201,
    `status=${s5.status} state=${state} code=${s5.body?.error?.code}`);
}

// ── 7. Pricing consistency: create with out-of-bounds offer rejected ──
{
  const e = est.get('vans');
  const r = await api('POST','/rides',PASSES[pi++],
    { serviceType:'move', category:'vans', city:'lahore',
      pickup:PICKUP, destination:DEST, cargo:cargo(100),
      passengerOfferMinor: 1, // below offerBoundMin
      pricingSnapshotId: e.pricingSnapshotId, paymentMethod:'CASH' },
    idem('ride-oob'));
  check('out-of-bounds offer rejected', r.status===422 || r.status===400,
    `status=${r.status} code=${r.body?.error?.code}`);
}

// ── 8. Rides/Courier isolation ──
{
  // driver sees the zip ride request; partner must not
  const rRide = await api('POST','/pricing/estimate',PASSES[estIdx++],
    { pickup:PICKUP, destination:DEST, category:'zip', city:'lahore', serviceType:'ride' },
    idem('est-zip'));
  const rr = await api('POST','/rides',PASSES[pi++],
    { serviceType:'ride', category:'zip', city:'lahore',
      pickup:PICKUP, destination:DEST, passengerCount:1,
      passengerOfferMinor: rRide.body?.data?.recommendedFareMinor ?? 10000,
      pricingSnapshotId: rRide.body?.data?.pricingSnapshotId,
      paymentMethod:'CASH' }, idem('ride-zip'));
  const zipRid = rr.body?.data?.rideId ?? rr.body?.data?.ride?.rideId;
  check('ride request created', rr.status===201, `status=${rr.status} ${JSON.stringify(rr.body?.error??'')}`);
  const drv = await api('GET','/rides/open?serviceType=ride','e2e-driver');
  const drvIds = (drv.body?.data?.rides ?? []).map((x:any)=>x.rideId);
  check('driver sees ride request', zipRid ? drvIds.includes(zipRid) : false, `ids=${drvIds.length}`);
  const part = await api('GET','/rides/open?serviceType=ride','e2e-p-trailer');
  const partIds = (part.body?.data?.rides ?? []).map((x:any)=>x.rideId);
  check('partner cannot see ride request', !partIds.includes(zipRid), `status=${part.status} n=${partIds.length}`);
  // partner cannot offer on a ride request
  if (zipRid) {
    const o = await offer('e2e-p-trailer', zipRid, rRide.body?.data?.recommendedFareMinor ?? 10000, 'iso-offer');
    check('partner offer on ride rejected', o.status===422 || o.status===403,
      `status=${o.status} code=${o.body?.error?.code}`);
  }
  // driver cannot see move requests
  const drvMove = await api('GET','/rides/open?serviceType=move','e2e-driver');
  const dmIds = (drvMove.body?.data?.rides ?? []).map((x:any)=>x.rideId);
  check('driver sees no move requests', dmIds.length===0, `n=${dmIds.length}`);
}

console.log('\n===== RESULTS =====');
for (const l of results) console.log(l);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
