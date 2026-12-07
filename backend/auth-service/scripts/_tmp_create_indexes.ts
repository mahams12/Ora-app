import { GoogleAuth } from 'google-auth-library';
import * as fs from 'fs';
import * as path from 'path';

const sa = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'secrets/service-account.json'), 'utf8'));
const proj = sa.project_id;
const spec = JSON.parse(fs.readFileSync(path.join(process.cwd(), '../..', 'firestore.indexes.json'), 'utf8'));

const auth = new GoogleAuth({
  credentials: sa,
  scopes: ['https://www.googleapis.com/auth/datastore', 'https://www.googleapis.com/auth/cloud-platform'],
});

async function main() {
  const client = await auth.getClient();
  const tok = await client.getAccessToken();
  const H = { Authorization: `Bearer ${tok.token}`, 'Content-Type': 'application/json' };
  // list existing
  const ex = new Set<string>();
  {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${proj}/databases/(default)/collectionGroups/-/indexes?pageSize=500`, { headers: H });
    const j = await r.json() as any;
    for (const ix of j.indexes ?? []) {
      const cg = ix.name.split('/collectionGroups/')[1].split('/')[0];
      ex.add(cg + '|' + JSON.stringify(ix.fields.map((f: any) => [f.fieldPath, f.order ?? f.arrayConfig])));
    }
    console.log('existing:', ex.size);
  }
  let created = 0, skipped = 0, failed = 0;
  for (const ix of spec.indexes) {
    const cg = ix.collectionGroup;
    const key = cg + '|' + JSON.stringify(ix.fields.map((f: any) => [f.fieldPath, f.order ?? f.arrayConfig]));
    if (ex.has(key)) { skipped++; continue; }
    const body = { queryScope: 'COLLECTION', fields: ix.fields.map((f: any) => f.arrayConfig ? { fieldPath: f.fieldPath, arrayConfig: 'CONTAINS' } : { fieldPath: f.fieldPath, order: f.order }) };
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${proj}/databases/(default)/collectionGroups/${cg}/indexes`, { method: 'POST', headers: H, body: JSON.stringify(body) });
    if (r.ok) { created++; console.log('created', cg, body.fields.map(f => f.fieldPath).join(',')); }
    else { const t = await r.text(); failed++; console.log('FAIL', cg, t.slice(0, 200)); }
  }
  console.log({ created, skipped, failed });
}
main().catch(e => { console.error(e); process.exit(1); });
