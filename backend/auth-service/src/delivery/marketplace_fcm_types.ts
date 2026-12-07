/**
 * STEP 6 — Marketplace FCM projector types & constants.
 *
 * Identifiers-only pushes that nudge the rental customer/vendor app to
 * re-fetch authoritative booking/inquiry state over HTTP. Push payloads
 * are never state — no names, prices or message bodies.
 */

import {
  D1_DEFAULT_SWEEP_BATCH,
  D1_LEASE_MS,
  D1_MAX_ATTEMPTS,
  D1_MAX_SWEEP_BATCH,
} from './d1_types';

export const MARKETPLACE_SUBSCRIBER = 'fcm_marketplace';
export const MARKETPLACE_FCM_TYPE = 'RENTAL_UPDATE';

/** Closed allowlist of marketplace outbox eventTypes that produce a push. */
export const MARKETPLACE_EVENT_TYPES: ReadonlySet<string> = new Set([
  'booking.requested',
  'booking.accepted',
  'booking.declined',
  'booking.confirmed',
  'booking.cancelled',
  'booking.completed',
  'inquiry.received',
  'inquiry.replied',
]);

if (MARKETPLACE_EVENT_TYPES.size > 30) {
  throw new Error('MARKETPLACE_EVENT_TYPES exceeds the Firestore `in` query limit.');
}

export const MKT_MAX_ATTEMPTS = D1_MAX_ATTEMPTS;
export const MKT_LEASE_MS = D1_LEASE_MS;
export const MKT_DEFAULT_SWEEP_BATCH = D1_DEFAULT_SWEEP_BATCH;
export const MKT_MAX_SWEEP_BATCH = D1_MAX_SWEEP_BATCH;

export function mktDeliveryDocId(eventId: string): string {
  return `${eventId}_${MARKETPLACE_SUBSCRIBER}`;
}
