import type { Firestore } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import { RideDomainError } from '../rides/types.js';
import { WalletError } from '../wallet/types.js';

const IDEM = 'idempotencyRecords';
const IN_FLIGHT_TTL_MS = 10 * 60 * 1000;

export function requireIdempotencyKey(raw: string | undefined): string {
  const key = raw?.trim() ?? '';
  if (key.length < 8 || key.length > 200) {
    throw new RideDomainError(
      'VALIDATION_ERROR',
      400,
      'Idempotency-Key header is required (8–200 characters).',
    );
  }
  return key;
}

export function hashRequest(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex');
}

export interface StoredReplay {
  httpStatus: number;
  body: unknown;
}

/**
 * Returns a stored replay when the key was already completed, or throws
 * when the key was reused with a different actor/body. Otherwise claims
 * the key (IN_FLIGHT) — call `completeIdempotency` to store the response.
 */
export async function claimIdempotencyKey(
  db: Firestore,
  key: string,
  requestHash: string,
  actorId: string,
): Promise<StoredReplay | null> {
  const ref = db.collection(IDEM).doc(key);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      const rec = snap.data() as {
        requestHash: string;
        actorId?: string;
        status: string;
        expiresAt?: string;
        responseSnapshot?: StoredReplay | null;
      };
      if (rec.actorId && rec.actorId !== actorId) {
        throw new RideDomainError(
          'IDEMPOTENCY_KEY_REUSED',
          409,
          'Idempotency-Key was reused by a different actor.',
        );
      }
      if (rec.requestHash !== requestHash) {
        throw new RideDomainError(
          'IDEMPOTENCY_KEY_REUSED',
          409,
          'Idempotency-Key was reused with a different request body.',
        );
      }
      if (rec.status === 'SUCCEEDED' && rec.responseSnapshot) {
        return rec.responseSnapshot;
      }
      // A definitively failed request (validation/business rejection — the
      // mutation transaction rolled back or never ran) must not block a
      // retry: fall through and re-claim the key below.
      if (rec.status !== 'FAILED') {
        const inFlightFresh =
          rec.expiresAt && Date.parse(rec.expiresAt) > Date.now();
        if (inFlightFresh) {
          throw new RideDomainError(
            'IDEMPOTENCY_IN_FLIGHT',
            409,
            'A request with this Idempotency-Key is still in progress.',
          );
        }
      }
    }
    tx.set(ref, {
      requestHash,
      actorId,
      status: 'IN_FLIGHT',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + IN_FLIGHT_TTL_MS).toISOString(),
      responseSnapshot: null,
    });
    return null;
  });
}

export async function completeIdempotency(
  db: Firestore,
  key: string,
  replay: StoredReplay,
): Promise<void> {
  await db.collection(IDEM).doc(key).set(
    { status: 'SUCCEEDED', responseSnapshot: replay, completedAt: new Date().toISOString() },
    { merge: true },
  );
}

/**
 * Marks the key FAILED so a retry may proceed. Only safe for definitive
 * rejections (validation/business 4xx) where the mutation transaction is
 * guaranteed not to commit — transient/internal errors must keep the
 * IN_FLIGHT record because the transaction outcome is in doubt.
 */
export async function failIdempotency(
  db: Firestore,
  key: string,
  failure: { httpStatus: number; code: string },
): Promise<void> {
  const ref = db.collection(IDEM).doc(key);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    if ((snap.data() as { status?: string }).status !== 'IN_FLIGHT') return;
    tx.set(
      ref,
      {
        status: 'FAILED',
        failureSnapshot: failure,
        failedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  });
}

/**
 * Best-effort failure marking for idempotent route handlers: domain errors
 * with a 4xx status are definitive rejections (mutations run in atomic
 * transactions, so a thrown 4xx means nothing committed). Anything else —
 * 5xx, network/Firestore errors — leaves the IN_FLIGHT record untouched.
 * Never throws: failure marking must not mask the original error.
 */
export async function releaseIdempotencyOnDefinitiveFailure(
  db: Firestore,
  key: string,
  err: unknown,
): Promise<void> {
  if (!(err instanceof RideDomainError) && !(err instanceof WalletError)) {
    return;
  }
  if (err.httpStatus < 400 || err.httpStatus >= 500) return;
  try {
    await failIdempotency(db, key, {
      httpStatus: err.httpStatus,
      code: err.code,
    });
  } catch {
    // Best effort — worst case the key stays blocked until IN_FLIGHT expiry.
  }
}
