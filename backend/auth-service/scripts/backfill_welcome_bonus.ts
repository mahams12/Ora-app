/**
 * Backfill the welcome bonus for users created before the grant shipped.
 * Runs the same transaction as registerUser: grantWelcomeBonusInsideTx is
 * idempotent via the deterministic ledger id `welcome-{uid}` — re-running
 * is a no-op for already-granted users. Sets rewards.welcomeBonus on the
 * user doc so the app can show the congratulations popup once.
 *
 * usage: npx tsx scripts/backfill_welcome_bonus.ts
 */
if (process.env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

import { initializeApp, cert, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grantWelcomeBonusInsideTx } from '../src/wallet/wallet';

async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const saPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    path.join(here, '../secrets/service-account.json');
  let credential = applicationDefault();
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sa = require(saPath);
    credential = cert(sa);
  } catch {
    // Emulator mode — ADC placeholder is fine.
  }
  if (getApps().length === 0) {
    initializeApp({ credential });
  }
  const db = getFirestore();
  const snap = await db.collection('users').get();
  let granted = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    const rewards = data.rewards as Record<string, unknown> | undefined;
    if (rewards && typeof rewards.welcomeBonus === 'object') continue;
    const now = new Date();
    const points = await db.runTransaction(async (tx) =>
      grantWelcomeBonusInsideTx(db, tx, doc.id, now),
    );
    if (points <= 0) continue;
    await doc.ref.update({
      rewards: {
        ...(rewards ?? {}),
        welcomeBonus: { points, grantedAt: now.toISOString() },
      },
      updatedAt: now.toISOString(),
    });
    granted += 1;
    console.log(`granted ${points} pts → ${doc.id}`);
  }
  console.log(`done — ${granted} user(s) granted, ${snap.size} scanned`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
