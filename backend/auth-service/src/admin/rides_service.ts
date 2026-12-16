import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { OperatorError } from './operators_service';
import {
  clearActiveRidePointerIfMatchTx,
  passengerActiveRideRef,
} from '../rides/active_ride_pointer';
import {
  COURIER_PARCEL_IN_TRANSIT,
  TERMINAL,
} from '../rides/state_machine';
import {
  COURIER_PROTOCOL_EVIDENCE,
  MAX_OFFERS_SUPERSEDE_IN_TXN,
} from '../rides/types';

const RIDES = 'rides';
const USERS = 'users';
const OFFERS = 'rideOffers';
const OUTBOX = 'outboxEvents';
const DISPATCH_WAVES = 'rideDispatchWaves';
const DISPUTES = 'disputes';
const RIDE_LIST_LIMIT = 50;
const RIDE_SCAN_LIMIT = 300;
const NON_TERMINAL_STATES = [
  'SEARCHING',
  'OFFERS_AVAILABLE',
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'RETURNING',
];

/** Display buckets for the admin UI tabs. */
type RideBucket = 'completed' | 'in_progress' | 'cancelled' | 'searching';

function bucketOf(state: string): RideBucket {
  if (state === 'RIDE_COMPLETED' || state === 'RIDE_CLOSED') return 'completed';
  if (
    state === 'CANCELLED' ||
    state === 'EXPIRED' ||
    state === 'NO_SHOW' ||
    state === 'RETURNED' ||
    state === 'DELIVERY_FAILED'
  )
    return 'cancelled';
  if (state === 'SEARCHING' || state === 'OFFERS_AVAILABLE') return 'searching';
  return 'in_progress'; // DRIVER_ASSIGNED/EN_ROUTE/ARRIVED, RIDE_STARTED, RETURNING
}

function v2HasCustody(ride: FirebaseFirestore.DocumentData): boolean {
  if (ride.courierProtocolVersion !== COURIER_PROTOCOL_EVIDENCE) return false;
  return (ride.stops ?? []).some(
    (s: { status?: string; type?: string }) =>
      s.status === 'DONE' && (s.type === 'PICKUP' || s.type === 'SHOP'),
  );
}

function fmtFare(r: FirebaseFirestore.DocumentData): { amount: number | null; currency: string | null } {
  const minor =
    typeof r.agreedFareMinor === 'number'
      ? r.agreedFareMinor
      : typeof r.passengerOfferMinor === 'number'
        ? r.passengerOfferMinor
        : typeof r.recommendedFareMinor === 'number'
          ? r.recommendedFareMinor
          : null;
  return {
    amount: minor !== null ? minor / 100 : null,
    currency: r.agreedFareCurrency ?? r.payoutCurrency ?? null,
  };
}

export class AdminRidesService {
  constructor(private readonly db: Firestore) {}

  async list(opts: {
    state?: string;
    q?: string;
    serviceType?: string;
    category?: string;
    city?: string;
    passengerId?: string;
    driverId?: string;
    createdAfter?: string;
    createdBefore?: string;
    fareMinMinor?: number;
    fareMaxMinor?: number;
    cursor?: string;
    limit?: number;
    unmask?: boolean;
  }) {
    const limit = Math.min(opts.limit ?? RIDE_LIST_LIMIT, 100);

    const serviceTypes = (opts.serviceType ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const countWhere = async (
      col: FirebaseFirestore.CollectionReference,
      states: string[] | null,
    ): Promise<number> => {
      if (!serviceTypes.length) {
        const q = states
          ? col.where('state', 'in', states).count()
          : col.count();
        return q.get().then((s) => s.data().count).catch(() => 0);
      }
      // One `in` (state) + one `==` (serviceType) per query is allowed, so
      // count each service type separately and sum.
      const counts = await Promise.all(
        serviceTypes.map((t) => {
          const q = states
            ? col.where('serviceType', '==', t).where('state', 'in', states).count()
            : col.where('serviceType', '==', t).count();
          return q.get().then((s) => s.data().count).catch(() => 0);
        }),
      );
      return counts.reduce((a, b) => a + b, 0);
    };

    const ridesCol = this.db.collection(RIDES);
    const [total, completed, cancelled, active] = await Promise.all([
      countWhere(ridesCol, null),
      countWhere(ridesCol, ['RIDE_COMPLETED', 'RIDE_CLOSED']),
      countWhere(ridesCol, ['CANCELLED', 'EXPIRED', 'NO_SHOW', 'RETURNED', 'DELIVERY_FAILED']),
      countWhere(ridesCol, [
        'SEARCHING',
        'OFFERS_AVAILABLE',
        'DRIVER_ASSIGNED',
        'DRIVER_EN_ROUTE',
        'DRIVER_ARRIVED',
        'RIDE_STARTED',
        'RETURNING',
      ]),
    ]);
    const stats = { total, completed, cancelled, inProgress: active };

    let query: FirebaseFirestore.Query = this.db
      .collection(RIDES)
      .orderBy('createdAt', 'desc');
    if (opts.cursor) {
      const cur = await this.db.collection(RIDES).doc(opts.cursor).get();
      if (cur.exists) query = query.startAfter(cur);
    }
    const snap = await query.limit(RIDE_SCAN_LIMIT).get();

    const q = (opts.q ?? '').trim().toLowerCase();
    const wantBucket = opts.state && opts.state !== 'all' ? opts.state : null;

    let docs = snap.docs;
    if (wantBucket) {
      docs = docs.filter((d) => {
        const b = bucketOf(String(d.data().state ?? ''));
        // "in_progress" tab covers both searching and moving states.
        if (wantBucket === 'in_progress') return b === 'in_progress' || b === 'searching';
        return b === wantBucket;
      });
    }
    if (serviceTypes.length) {
      docs = docs.filter((d) => serviceTypes.includes(String(d.data().serviceType ?? '')));
    }
    if (opts.category) docs = docs.filter((d) => d.data().category === opts.category);
    if (opts.city) docs = docs.filter((d) => String(d.data().city ?? '').toLowerCase() === opts.city!.toLowerCase());
    if (opts.passengerId) docs = docs.filter((d) => d.data().passengerId === opts.passengerId);
    if (opts.driverId) docs = docs.filter((d) => d.data().assignedDriverId === opts.driverId);
    const afterMs = opts.createdAfter ? Date.parse(opts.createdAfter) : NaN;
    if (Number.isFinite(afterMs)) {
      docs = docs.filter((d) => {
        const c = d.data().createdAt;
        const ms = c instanceof Timestamp ? c.toMillis() : Date.parse(String(c ?? ''));
        return Number.isFinite(ms) && ms >= afterMs;
      });
    }
    const beforeMs = opts.createdBefore ? Date.parse(opts.createdBefore) : NaN;
    if (Number.isFinite(beforeMs)) {
      docs = docs.filter((d) => {
        const c = d.data().createdAt;
        const ms = c instanceof Timestamp ? c.toMillis() : Date.parse(String(c ?? ''));
        return Number.isFinite(ms) && ms <= beforeMs;
      });
    }
    if (typeof opts.fareMinMinor === 'number') {
      docs = docs.filter((d) => {
        const f = fmtFare(d.data());
        return f.amount != null && f.amount * 100 >= opts.fareMinMinor!;
      });
    }
    if (typeof opts.fareMaxMinor === 'number') {
      docs = docs.filter((d) => {
        const f = fmtFare(d.data());
        return f.amount != null && f.amount * 100 <= opts.fareMaxMinor!;
      });
    }
    if (q) {
      docs = docs.filter(
        (d) =>
          d.id.toLowerCase().startsWith(q) ||
          String(d.data().passengerId ?? '').toLowerCase().startsWith(q) ||
          String(d.data().assignedDriverId ?? '').toLowerCase().startsWith(q),
      );
    }
    docs = docs.slice(0, limit);

    // Resolve passenger/driver names.
    const uids = new Set<string>();
    for (const d of docs) {
      const r = d.data();
      if (r.passengerId) uids.add(String(r.passengerId));
      if (r.assignedDriverId) uids.add(String(r.assignedDriverId));
    }
    const userSnaps = uids.size
      ? await this.db.getAll(
          ...[...uids].map((id) => this.db.collection(USERS).doc(id)),
        )
      : [];
    const names = new Map<string, string>();
    for (const s of userSnaps) {
      if (!s.exists) continue;
      const u = s.data()!;
      names.set(
        s.id,
        (typeof u.displayName === 'string' && u.displayName) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
          s.id.slice(0, 10),
      );
    }

    const items = docs.map((d) => {
      const r = d.data();
      const fare = fmtFare(r);
      return {
        rideId: d.id,
        state: r.state ?? 'UNKNOWN',
        bucket: bucketOf(String(r.state ?? '')),
        passenger: opts.unmask
          ? (names.get(String(r.passengerId)) ?? '—')
          : r.passengerId ? `•••${String(r.passengerId).slice(-4)}` : '—',
        passengerId: r.passengerId ?? null,
        driver: r.assignedDriverId
          ? opts.unmask
            ? (names.get(String(r.assignedDriverId)) ?? '—')
            : `•••${String(r.assignedDriverId).slice(-4)}`
          : null,
        driverId: r.assignedDriverId ?? null,
        serviceType: r.serviceType ?? 'ride',
        category: r.category ?? null,
        city: r.city ?? null,
        fareAmount: fare.amount,
        fareCurrency: fare.currency,
        pickupAddress: r.pickup?.address ?? null,
        destinationAddress: r.destination?.address ?? null,
        createdAt:
          typeof r.createdAt === 'string'
            ? r.createdAt
            : r.createdAt instanceof Timestamp
              ? r.createdAt.toDate().toISOString()
              : null,
      };
    });
    const nextCursor =
      docs.length === limit && snap.docs.length === RIDE_SCAN_LIMIT
        ? (docs[docs.length - 1]?.id ?? null)
        : null;
    return { items, stats, nextCursor };
  }

  /** GET /rides/active — non-terminal rides ops monitor (spec §rides). */
  async active() {
    const snap = await this.db
      .collection(RIDES)
      .where('state', 'in', NON_TERMINAL_STATES)
      .limit(200)
      .get()
      .catch(() => null);
    const now = Date.now();
    const items = (snap?.docs ?? [])
      .map((d) => {
        const r = d.data();
        const created =
          r.createdAt instanceof Timestamp
            ? r.createdAt.toMillis()
            : Date.parse(String(r.createdAt ?? ''));
        return {
          rideId: d.id,
          state: r.state ?? 'UNKNOWN',
          serviceType: r.serviceType ?? 'ride',
          category: r.category ?? null,
          city: r.city ?? null,
          passengerId: r.passengerId ?? null,
          driverId: r.assignedDriverId ?? null,
          ageMinutes: Number.isFinite(created)
            ? Math.max(0, Math.floor((now - created) / 60000))
            : null,
          createdAt: Number.isFinite(created) ? new Date(created).toISOString() : null,
        };
      })
      .sort((a, b) => (b.ageMinutes ?? 0) - (a.ageMinutes ?? 0));
    return { items, count: items.length };
  }

  async detail(rideId: string, opts?: { unmask?: boolean }) {
    const snap = await this.db.collection(RIDES).doc(rideId).get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Ride not found.');
    const r = snap.data()!;
    const fare = fmtFare(r);
    const unmask = opts?.unmask === true;

    const uids = [r.passengerId, r.assignedDriverId].filter(Boolean).map(String);
    const userSnaps = uids.length
      ? await this.db.getAll(...uids.map((id) => this.db.collection(USERS).doc(id)))
      : [];
    const names = new Map<string, string>();
    for (const s of userSnaps) {
      if (!s.exists) continue;
      const u = s.data()!;
      names.set(
        s.id,
        (typeof u.displayName === 'string' && u.displayName) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
          s.id.slice(0, 10),
      );
    }

    const iso = (v: unknown) =>
      typeof v === 'string' ? v : v instanceof Timestamp ? v.toDate().toISOString() : null;
    const state = String(r.state ?? 'UNKNOWN');

    // Spec §rides detail: state timeline (outboxEvents) + offers + dispatch
    // waves + dispute context — all bounded reads.
    const [eventsSnap, offersSnap, wavesSnap, disputesSnap] = await Promise.all([
      this.db
        .collection(OUTBOX)
        .where('aggregateId', '==', rideId)
        .limit(50)
        .get()
        .catch(() => null),
      this.db
        .collection(OFFERS)
        .where('rideId', '==', rideId)
        .limit(30)
        .get()
        .catch(() => null),
      this.db
        .collection(DISPATCH_WAVES)
        .where('rideId', '==', rideId)
        .limit(10)
        .get()
        .catch(() => null),
      this.db
        .collection(DISPUTES)
        .where('rideId', '==', rideId)
        .limit(10)
        .get()
        .catch(() => null),
    ]);

    const name = (uid: string) =>
      unmask ? (names.get(uid) ?? '—') : `•••${uid.slice(-4)}`;

    return {
      rideId,
      state,
      bucket: bucketOf(state),
      version: r.version ?? 0,
      cancellable:
        !TERMINAL.has(state as never) &&
        state !== 'RIDE_COMPLETED' &&
        !(
          (r.serviceType === 'courier' || r.serviceType === 'buy_deliver') &&
          COURIER_PARCEL_IN_TRANSIT.has(state as never) &&
          (r.courierProtocolVersion !== COURIER_PROTOCOL_EVIDENCE || v2HasCustody(r))
        ),
      passenger: r.passengerId
        ? { uid: String(r.passengerId), name: name(String(r.passengerId)) }
        : null,
      driver: r.assignedDriverId
        ? { uid: String(r.assignedDriverId), name: name(String(r.assignedDriverId)) }
        : null,
      serviceType: r.serviceType ?? 'ride',
      category: r.category ?? null,
      city: r.city ?? null,
      pickup: r.pickup?.address ?? null,
      destination: r.destination?.address ?? null,
      distanceKm: typeof r.distanceKm === 'number' ? r.distanceKm : null,
      estimatedDurationMin:
        typeof r.estimatedDurationMin === 'number' ? r.estimatedDurationMin : null,
      fareAmount: fare.amount,
      fareCurrency: fare.currency,
      paymentMethod: r.paymentMethod ?? null,
      cancelledBy: r.cancelledBy ?? null,
      cancellationReason: r.cancellationReason ?? null,
      cancellationFeeMinor:
        typeof r.cancellationFeeMinor === 'number'
          ? r.cancellationFeeMinor
          : null,
      disputeStatus: typeof r.disputeStatus === 'string' ? r.disputeStatus : null,
      partialFulfillment: r.partialFulfillment === true,
      adminIntervention: r.adminIntervention === true,
      createdAt: iso(r.createdAt),
      assignedAt: iso(r.assignedAt),
      arrivedAt: iso(r.arrivedAt),
      startedAt: iso(r.startedAt),
      completedAt: iso(r.completedAt),
      closedAt: iso(r.closedAt),
      expiresAt: iso(r.expiresAt),
      // No dedicated field — the ride.cancelled outbox event carries the
      // timestamp; fall back to the last mutation for cancelled states.
      cancelledAt:
        (eventsSnap?.docs ?? [])
          .map((e) => e.data())
          .find((ev) => ev.eventType === 'ride.cancelled')
          ? iso(
              (eventsSnap?.docs ?? [])
                .map((e) => e.data())
                .find((ev) => ev.eventType === 'ride.cancelled')
                ?.occurredAt,
            )
          : bucketOf(state) === 'cancelled'
            ? iso(r.updatedAt)
            : null,
      updatedAt: iso(r.updatedAt),
      events: (eventsSnap?.docs ?? [])
        .map((e) => {
          const ev = e.data();
          return {
            eventType: ev.eventType ?? null,
            occurredAt: iso(ev.occurredAt),
            payload: ev.payload ?? null,
          };
        })
        .sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt))),
      offers: (offersSnap?.docs ?? []).map((o) => {
        const x = o.data();
        return {
          offerId: x.offerId ?? o.id,
          driverId: x.driverId ?? null,
          status: x.status ?? null,
          amountMinor: x.amountMinor ?? null,
          expiresAt: iso(x.expiresAt),
        };
      }),
      dispatchWaves: (wavesSnap?.docs ?? []).map((w) => {
        const x = w.data();
        return {
          waveNumber: x.waveNumber ?? null,
          radiusKm: x.radiusKm ?? null,
          driverCount: Array.isArray(x.driverIds) ? x.driverIds.length : null,
          status: x.status ?? null,
          createdAt: iso(x.createdAt),
        };
      }),
      disputes: (disputesSnap?.docs ?? []).map((d) => ({
        disputeId: d.id,
        status: d.data().status ?? null,
        category: d.data().category ?? null,
      })),
    };
  }

  /**
   * Admin force-cancel (spec §rides): terminal → 409; courier custody →
   * CUSTODY_LOCKED; cancelledBy='admin' + adminIntervention; normal cancel
   * outbox events; passenger active-ride pointer released; pending offers
   * expired — all in one transaction.
   */
  async forceCancel(rideId: string, actorUid: string, reason: string) {
    const trimmed = reason?.trim();
    if (!trimmed) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'Cancellation reason is required.');
    }
    const rideRef = this.db.collection(RIDES).doc(rideId);
    const nowIso = new Date().toISOString();

    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(rideRef);
      if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Ride not found.');
      const ride = snap.data()!;
      const state = String(ride.state ?? '');

      if (TERMINAL.has(state as never) || state === 'RIDE_COMPLETED') {
        throw new OperatorError('STATE_CONFLICT', 409, `Ride is already ${state.toLowerCase()}.`);
      }
      if (
        (ride.serviceType === 'courier' || ride.serviceType === 'buy_deliver') &&
        COURIER_PARCEL_IN_TRANSIT.has(state as never) &&
        (ride.courierProtocolVersion !== COURIER_PROTOCOL_EVIDENCE ||
          v2HasCustody(ride))
      ) {
        throw new OperatorError(
          'CUSTODY_LOCKED',
          409,
          'Parcel is in driver custody — it must be delivered or returned first.',
        );
      }

      // All reads before writes.
      const pointerSnap = ride.passengerId
        ? await tx.get(passengerActiveRideRef(this.db, String(ride.passengerId)))
        : null;
      const isPreAssign = state === 'SEARCHING' || state === 'OFFERS_AVAILABLE';
      const pendingOfferDocs = isPreAssign
        ? (
            await tx.get(
              this.db
                .collection(OFFERS)
                .where('rideId', '==', rideId)
                .where('status', '==', 'PENDING')
                .limit(MAX_OFFERS_SUPERSEDE_IN_TXN),
            )
          ).docs
        : [];

      const nextVersion = (ride.version ?? 0) + 1;
      tx.update(rideRef, {
        state: 'CANCELLED',
        version: nextVersion,
        cancelledBy: 'admin',
        adminIntervention: true,
        cancellationReason: trimmed.slice(0, 200),
        updatedAt: nowIso,
      });

      for (const doc of pendingOfferDocs) {
        const o = doc.data();
        tx.update(doc.ref, { status: 'EXPIRED' });
        const offerEventId = randomUUID();
        tx.set(this.db.collection(OUTBOX).doc(offerEventId), {
          eventId: offerEventId,
          eventType: 'ride.offer.expired',
          aggregateType: 'ride',
          aggregateId: rideId,
          aggregateVersion: nextVersion,
          schemaVersion: 1,
          occurredAt: nowIso,
          payload: {
            rideId,
            offerId: o.offerId ?? doc.id,
            driverId: o.driverId,
            reason: 'parent_ride_cancelled',
            expiresAt: o.expiresAt,
          },
          publishState: 'PENDING',
          attemptCount: 0,
          nextAttemptAt: nowIso,
        });
      }

      if (ride.passengerId) {
        clearActiveRidePointerIfMatchTx(
          tx,
          this.db,
          String(ride.passengerId),
          rideId,
          pointerSnap,
        );
      }

      const eventId = randomUUID();
      tx.set(this.db.collection(OUTBOX).doc(eventId), {
        eventId,
        eventType: 'ride.cancelled',
        aggregateType: 'ride',
        aggregateId: rideId,
        aggregateVersion: nextVersion,
        schemaVersion: 1,
        occurredAt: nowIso,
        payload: {
          cancelledBy: 'admin',
          adminUid: actorUid,
          fromState: state,
          reason: trimmed.slice(0, 200),
        },
        publishState: 'PENDING',
        attemptCount: 0,
        nextAttemptAt: nowIso,
      });
    });
    return this.detail(rideId);
  }
}
