import { randomUUID } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';

/**
 * STEP 6 — outbox writer for rental booking + inquiry events.
 *
 * Events are written inside the same transaction as the domain mutation
 * (outbox pattern) with `publishState: 'PENDING'`; the marketplace FCM
 * projector sweeps them and emits identifiers-only data pushes. Payloads
 * carry actor + entity ids only — never names, phone numbers or prices.
 */
const OUTBOX = 'outboxEvents';

export function emitOutboxEvent(
  tx: Transaction,
  db: Firestore,
  input: {
    eventType: string;
    aggregateType: 'rental_booking' | 'rental_inquiry' | 'service_inquiry';
    aggregateId: string;
    aggregateVersion: number;
    correlationId: string;
    actorUid: string;
    payload?: Record<string, unknown>;
  },
): string {
  const eventId = randomUUID();
  const at = new Date().toISOString();
  tx.set(db.collection(OUTBOX).doc(eventId), {
    eventId,
    eventType: input.eventType,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    aggregateVersion: input.aggregateVersion,
    schemaVersion: 1,
    occurredAt: at,
    correlationId: input.correlationId,
    causationId: input.actorUid,
    payload: {
      actorUid: input.actorUid,
      ...(input.payload ?? {}),
    },
    publishState: 'PENDING',
    attemptCount: 0,
    nextAttemptAt: at,
  });
  return eventId;
}
