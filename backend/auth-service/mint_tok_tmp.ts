process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID='oraapp-a9be5';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
async function main(){
  initializeApp({ projectId:'oraapp-a9be5' });
  const t=await getAuth().createCustomToken('fdPWLBUzmaPqiAJ5kn6BEm39VJZK');
  console.log(t);
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
