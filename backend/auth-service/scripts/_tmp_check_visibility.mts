process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
initializeApp({ projectId:'oraapp-a9be5' });
const auth=getAuth();
const API='http://localhost:8080/v1';
async function token(uid:string){const c=await auth.createCustomToken(uid);const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c,returnSecureToken:true})});return (await r.json() as any).idToken;}
for(const [name,phone] of [['TRAILER','+923001110106'],['TRUCK','+923001110105'],['VAN','+923001110104'],['PICKUP','+923001110103']] as const){
  const u=await auth.getUserByPhoneNumber(phone); const t=await token(u.uid);
  const r=await fetch(`${API}/rides/open?serviceType=move&limit=50`,{headers:{Authorization:`Bearer ${t}`}});
  const j=await r.json() as any;
  const rides=j?.data?.rides??[];
  const wt=rides.filter((x:any)=>x.rideId==='de5bc680-7051-46e7-ae95-8f6b6c4be573'||x.rideId==='44ea0267-5bb2-4b70-a56f-eb71eba5b0ba');
  console.log(name, 'total open move:',rides.length,'| weight-test rides visible:',wt.map((x:any)=>`${x.rideId.slice(0,8)} ${x.cargo?.weightKg}kg`).join(', ')||'NONE');
}
