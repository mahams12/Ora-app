/**
 * Driver-invitation API — inDrive-style incoming-request flow.
 *
 * A dispatch wave (rideDispatchWaves doc) IS the invitation: its driverIds are
 * the invited drivers and inviteExpiresAt (server-generated, N4_INVITE_TTL_MS)
 * is the single authoritative countdown deadline.
 *
 * Accept → creates a PASSENGER_PRICE_ACCEPTED fare offer through the existing
 * RideService.createOffer transaction (passenger still selects — accept is
 * NOT an assignment). Decline → durable per-driver response ledger
 * (driverInviteResponses). Both are idempotent and safe to retry.
 *
 * The response doc doubles as a claim: whichever of accept/decline commits
 * first wins, so concurrent taps cannot produce both an offer and a decline.
 */

import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedCaller } from '../types';
import { logSafe } from '../http/errors';
import { assertWalletEligibleInsideTx } from '../wallet/wallet';
import { WalletError } from '../wallet/types';
import {
  assertCanServeServiceType,
  assertDeliveryEligible,
  canServeServiceType,
  loadActor,
} from './eligibility';
import { RideService } from './ride_service';
import { RideDomainError, type RideDoc } from './types';
import {
  DISPATCH_WAVES,
  DRIVER_INVITE_RESPONSES,
  DISPATCHABLE_STATES,
  inviteResponseDocId,
  isInviteExpired,
  type DispatchWaveDoc,
  type DriverInviteResponseDoc,
  type InviteResponseKind,
} from './dispatch_types';

const RIDES = 'rides';
/**
 * Server-side newest-first listing bound. Requires composite index
 * rideDispatchWaves (driverIds ARRAY_CONTAINS, createdAt DESC) — declared in
 * firestore.indexes.json. Fetching only the page means a driver with hundreds
 * of historical wave memberships still sees their newest ACTIVE invite.
 */
const INVITED_PAGE_LIMIT = 25;

export type InviteStatus =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'RESPONDED_ACCEPTED'
  | 'RESPONDED_DECLINED'
  | 'CLOSED';

export interface InvitedRideItem {
  rideId: string;
  waveId: string;
  waveNumber: number;
  status: InviteStatus;
  inviteExpiresAt: string | null;
  respondedAt: string | null;
  offerId: string | null;
  pickup: { lat: number; lng: number; address?: string };
  destination: { lat: number; lng: number; address?: string };
  passengerOfferMinor: number;
  currency: string;
  serviceType: string;
  category: string;
  /** Women-Only rides — the request is restricted to flagged women drivers. */
  womenOnly: boolean;
  distanceKm: number | null;
  passengerCount: number;
  /**
   * Ora Courier — driver-visible parcel summary (no contact info; names and
   * phones stay on the ride doc and are exposed to the assigned driver only).
   */
  parcel?: {
    parcelCategory: string;
    size: string;
    weightKg: number;
    quantity: number;
    description: string;
    handlingInstructions: string | null;
    photoUrl: string | null;
  };
  /** Ora Courier — sender-requested vehicle class (null = any vehicle). */
  courierVehicle?: string | null;
  /** Ora Courier v2 — itinerary + budget for invite evaluation. */
  courierProtocolVersion?: number | null;
  stops?: Array<{
    seq: number;
    type: string;
    location: { lat: number; lng: number; address?: string };
    label: string | null;
    items?: { name: string; qty: number; note: string | null }[];
    shopBudgetMinor: number | null;
  }>;
  shopping?: { totalBudgetMinor: number; paymentArrangement: string } | null;
}

// inviteExpiryMs/isInviteExpired live in dispatch_types (shared with
// listOpenRides invite-aware filtering).

export interface InviteServiceHooks {
  /**
   * Fired after a decline commits — lets dispatch check whether the latest
   * wave is fully resolved and pull the next wave forward without waiting
   * out the cadence. Errors are swallowed by the caller; the deadline task
   * and sweep remain the backstop.
   */
  onWaveResponded?: (rideId: string, correlationId: string) => Promise<void>;
}

export class InviteService {
  constructor(
    private readonly db: Firestore,
    private readonly rides: RideService,
    private readonly hooks?: InviteServiceHooks,
  ) {}

  /**
   * GET /v1/rides/invited — waves that invited this driver, newest first.
   * Bounded array-contains scan; join rides + responses via batched getAll.
   */
  async listInvited(input: {
    caller: AuthenticatedCaller;
    nowMs?: number;
  }): Promise<{ httpStatus: number; body: unknown }> {
    const nowMs = input.nowMs ?? Date.now();
    const actor = await loadActor(this.db, input.caller.uid);
    assertDeliveryEligible(actor);

    const waveSnap = await this.db
      .collection(DISPATCH_WAVES)
      .where('driverIds', 'array-contains', input.caller.uid)
      .orderBy('createdAt', 'desc')
      .limit(INVITED_PAGE_LIMIT)
      .get();

    const waves = waveSnap.docs.map((d) => d.data() as DispatchWaveDoc);

    // Batch-load rides + per-driver response docs.
    const rideRefs = waves.map((w) =>
      this.db.collection(RIDES).doc(w.rideId),
    );
    const responseRefs = waves.map((w) =>
      this.db
        .collection(DRIVER_INVITE_RESPONSES)
        .doc(inviteResponseDocId(w.waveId, input.caller.uid)),
    );
    const [rideSnaps, responseSnaps] = await Promise.all([
      rideRefs.length ? this.db.getAll(...rideRefs) : Promise.resolve([]),
      responseRefs.length
        ? this.db.getAll(...responseRefs)
        : Promise.resolve([]),
    ]);

    const items: InvitedRideItem[] = [];
    for (let i = 0; i < waves.length; i += 1) {
      const wave = waves[i];
      const rideSnap = rideSnaps[i];
      if (!rideSnap.exists) continue; // ride gone — nothing actionable
      const ride = rideSnap.data() as RideDoc;
      // Domain isolation — invitations are already pool-scoped at wave
      // creation, but a caller must never surface cross-domain work even if
      // legacy/foreign wave membership exists: logistics requests are
      // exclusive to logistics partners, everything else to drivers.
      if (!canServeServiceType(actor, ride.serviceType)) continue;
      const response = responseSnaps[i].exists
        ? (responseSnaps[i].data() as DriverInviteResponseDoc)
        : null;

      let status: InviteStatus;
      if (response?.response === 'ACCEPTED') {
        status = 'RESPONDED_ACCEPTED';
      } else if (response?.response === 'DECLINED') {
        status = 'RESPONDED_DECLINED';
      } else if (
        ride.assignedDriverId != null ||
        !(DISPATCHABLE_STATES as readonly string[]).includes(ride.state) ||
        ride.requestVersion !== wave.requestVersion
      ) {
        status = 'CLOSED';
      } else if (isInviteExpired(wave, nowMs)) {
        status = 'EXPIRED';
      } else {
        status = 'ACTIVE';
      }

      items.push({
        rideId: wave.rideId,
        waveId: wave.waveId,
        waveNumber: wave.waveNumber,
        status,
        inviteExpiresAt: wave.inviteExpiresAt ?? null,
        respondedAt: response?.createdAt ?? null,
        offerId: response?.offerId ?? null,
        pickup: ride.pickup,
        destination: ride.destination,
        passengerOfferMinor: ride.passengerOfferMinor,
        currency: 'PKR',
        serviceType: ride.serviceType,
        category: ride.category,
        womenOnly: ride.womenOnly === true,
        distanceKm: ride.distanceKm,
        passengerCount: ride.passengerCount,
        ...(ride.serviceType === 'courier' && ride.parcel
          ? {
              parcel: {
                parcelCategory: ride.parcel.parcelCategory,
                size: ride.parcel.size,
                weightKg: ride.parcel.weightKg,
                quantity: ride.parcel.quantity,
                description: ride.parcel.description,
                handlingInstructions: ride.parcel.handlingInstructions,
                photoUrl: ride.parcel.photoUrl,
              },
              courierVehicle: ride.courierVehicle ?? null,
            }
          : {}),
        // Ora Move — non-contact cargo summary for invite evaluation.
        ...(ride.serviceType === 'move' && ride.cargo
          ? {
              cargo: {
                shipmentType: ride.cargo.shipmentType,
                destinationCity: ride.cargo.destinationCity,
                cargoType: ride.cargo.cargoType,
                weightKg: ride.cargo.weightKg,
                packageCount: ride.cargo.packageCount,
                dimensionsCm: ride.cargo.dimensionsCm,
                description: ride.cargo.description,
                fragile: ride.cargo.fragile,
                heavyCargo: ride.cargo.heavyCargo,
                handlingInstructions: ride.cargo.handlingInstructions,
                deliveryTime: ride.cargo.deliveryTime ?? null,
                photos: ride.cargo.photos ?? [],
              },
            }
          : {}),
        // Ora Courier v2 — itinerary + shopping budget for invite eval.
        ...(Array.isArray(ride.stops) && ride.stops.length > 0
          ? {
              courierProtocolVersion: ride.courierProtocolVersion ?? null,
              stops: ride.stops.map((s) => ({
                seq: s.seq,
                type: s.type,
                location: s.location,
                label: s.label,
                ...(s.items ? { items: s.items } : {}),
                shopBudgetMinor: s.shopBudgetMinor ?? null,
              })),
              shopping: ride.shopping
                ? {
                    totalBudgetMinor: ride.shopping.totalBudgetMinor,
                    paymentArrangement: ride.shopping.paymentArrangement,
                  }
                : null,
            }
          : {}),
      });
    }

    return {
      httpStatus: 200,
      body: {
        data: {
          items,
          // Client computes remaining = inviteExpiresAt - (serverNow + rtt/2).
          serverNowMs: nowMs,
        },
      },
    };
  }

  /**
   * POST /v1/rides/:rideId/invites/:waveId/accept
   * Validates the invitation (ownership + authoritative expiry), then creates
   * the fare offer via createOffer under a deterministic idempotency key.
   */
  async acceptInvite(input: {
    caller: AuthenticatedCaller;
    rideId: string;
    waveId: string;
    correlationId: string;
    nowMs?: number;
  }): Promise<{ httpStatus: number; body: unknown }> {
    const nowMs = input.nowMs ?? Date.now();
    const wave = await this.loadOwnedWave(input);

    // Domain isolation, checked BEFORE the accept claim is written — a
    // cross-domain actor must fail fast with the eligibility error rather
    // than burning their one-shot claim and tripping over createOffer later.
    const preRideSnap = await this.db
      .collection(RIDES)
      .doc(input.rideId)
      .get();
    if (preRideSnap.exists) {
      const actor = await loadActor(this.db, input.caller.uid);
      assertCanServeServiceType(
        actor,
        (preRideSnap.data() as RideDoc).serviceType,
      );
    }

    const responseRef = this.db
      .collection(DRIVER_INVITE_RESPONSES)
      .doc(inviteResponseDocId(wave.waveId, input.caller.uid));

    // Fast path: idempotent replay.
    const prior = await responseRef.get();
    if (prior.exists) {
      const doc = prior.data() as DriverInviteResponseDoc;
      if (doc.response === 'DECLINED') {
        throw new RideDomainError(
          'INVITE_ALREADY_RESPONDED',
          409,
          'Invitation already declined.',
        );
      }
      if (doc.offerId != null) {
        return this.acceptedResponse(input.rideId, wave, doc.offerId);
      }
      // Claim exists but offer creation did not finish — fall through to retry
      // (deterministic idempotency key replays the prior createOffer).
    } else {
      if (isInviteExpired(wave, nowMs)) {
        throw new RideDomainError(
          'INVITE_EXPIRED',
          409,
          'Invitation has expired.',
        );
      }
      // Claim the invite before creating the offer — first writer wins vs
      // a concurrent decline.
      const claimed = await this.db.runTransaction(async (tx) => {
        const snap = await tx.get(responseRef);
        if (snap.exists) return false;
        // Shared-wallet eligibility — a negative balance blocks new accepts
        // until the partner recharges (settlement itself is never blocked).
        try {
          await assertWalletEligibleInsideTx(this.db, tx, input.caller.uid);
        } catch (e) {
          if (e instanceof WalletError) {
            throw new RideDomainError(e.code, e.httpStatus, e.message);
          }
          throw e;
        }
        // Availability gate — an offline driver/partner must not burn their
        // one-shot claim; createOffer re-checks again in its own tx.
        const availSnap = await tx.get(
          this.db.collection('drivers').doc(input.caller.uid),
        );
        const availState = availSnap.exists
          ? (availSnap.data() as Record<string, unknown>).availabilityState
          : null;
        if (availState !== 'online') {
          throw new RideDomainError(
            'DRIVER_OFFLINE',
            403,
            'You are offline. Go online to accept jobs.',
          );
        }
        const claim: DriverInviteResponseDoc = {
          responseId: inviteResponseDocId(wave.waveId, input.caller.uid),
          rideId: input.rideId,
          waveId: wave.waveId,
          driverId: input.caller.uid,
          response: 'ACCEPTED',
          createdAt: new Date(nowMs).toISOString(),
        };
        tx.set(responseRef, claim as unknown as Record<string, unknown>);
        return true;
      });
      if (!claimed) {
        const now2 = await responseRef.get();
        const doc = now2.data() as DriverInviteResponseDoc;
        if (doc.response === 'DECLINED') {
          throw new RideDomainError(
            'INVITE_ALREADY_RESPONDED',
            409,
            'Invitation already declined.',
          );
        }
        if (doc.offerId != null) {
          return this.acceptedResponse(input.rideId, wave, doc.offerId);
        }
      }
    }

    // Re-read the ride for the accept-amount (createOffer revalidates all of
    // this inside its own transaction anyway).
    const rideSnap = await this.db.collection(RIDES).doc(input.rideId).get();
    if (!rideSnap.exists) {
      throw new RideDomainError('RIDE_NOT_FOUND', 404, 'Ride not found.');
    }
    const ride = rideSnap.data() as RideDoc;

    const result = await this.rides.createOffer({
      caller: input.caller,
      rideId: input.rideId,
      body: {
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: ride.passengerOfferMinor,
        expectedRequestVersion: wave.requestVersion,
      },
      // Deterministic key → network retries and double taps replay, never
      // duplicate.
      idempotencyKeyHeader: `invite_accept_${wave.waveId}_${input.caller.uid}`,
      correlationId: input.correlationId,
    });

    const offerId = (
      (result.body as { data?: { offerId?: string } }).data ?? {}
    ).offerId;
    if (offerId) {
      await responseRef.set(
        { offerId } as Record<string, unknown>,
        { merge: true },
      );
    }

    logSafe('INVITE_ACCEPT', {
      operation: 'INVITE_ACCEPT',
      requestId: input.correlationId,
      actorId: input.caller.uid,
      rideId: input.rideId,
      waveId: wave.waveId,
      offerId: offerId ?? null,
    });
    return result;
  }

  /**
   * POST /v1/rides/:rideId/invites/:waveId/decline
   * Durable + idempotent. Declining after expiry is allowed (records intent;
   * the invite can no longer be accepted either way). Dispatch waves never
   * wait on responses, so decline/expiry never blocks other drivers.
   */
  async declineInvite(input: {
    caller: AuthenticatedCaller;
    rideId: string;
    waveId: string;
    correlationId: string;
    nowMs?: number;
  }): Promise<{ httpStatus: number; body: unknown }> {
    const nowMs = input.nowMs ?? Date.now();
    const wave = await this.loadOwnedWave(input);

    const responseRef = this.db
      .collection(DRIVER_INVITE_RESPONSES)
      .doc(inviteResponseDocId(wave.waveId, input.caller.uid));

    const outcome = await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(responseRef);
      if (snap.exists) {
        return snap.data() as DriverInviteResponseDoc;
      }
      const doc: DriverInviteResponseDoc = {
        responseId: inviteResponseDocId(wave.waveId, input.caller.uid),
        rideId: input.rideId,
        waveId: wave.waveId,
        driverId: input.caller.uid,
        response: 'DECLINED',
        createdAt: new Date(nowMs).toISOString(),
      };
      tx.set(responseRef, doc as unknown as Record<string, unknown>);
      return doc;
    });

    if (outcome.response === 'ACCEPTED') {
      throw new RideDomainError(
        'INVITE_ALREADY_RESPONDED',
        409,
        'Invitation already accepted.',
      );
    }

    logSafe('INVITE_DECLINE', {
      operation: 'INVITE_DECLINE',
      requestId: input.correlationId,
      actorId: input.caller.uid,
      rideId: input.rideId,
      waveId: wave.waveId,
    });

    // Fast path: if this decline resolved the whole wave, dispatch pulls the
    // next wave forward now instead of waiting for the cadence deadline.
    if (this.hooks?.onWaveResponded) {
      try {
        await this.hooks.onWaveResponded(input.rideId, input.correlationId);
      } catch (err) {
        logSafe('INVITE_DECLINE_ACCELERATE_FAILED', {
          operation: 'INVITE_DECLINE_ACCELERATE_FAILED',
          requestId: input.correlationId,
          rideId: input.rideId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      httpStatus: 200,
      body: {
        data: {
          rideId: input.rideId,
          waveId: wave.waveId,
          response: 'DECLINED' as InviteResponseKind,
        },
      },
    };
  }

  /** Load wave, verify it belongs to this ride and invited this driver. */
  private async loadOwnedWave(input: {
    caller: AuthenticatedCaller;
    rideId: string;
    waveId: string;
  }): Promise<DispatchWaveDoc> {
    const actor = await loadActor(this.db, input.caller.uid);
    assertDeliveryEligible(actor);

    const snap = await this.db
      .collection(DISPATCH_WAVES)
      .doc(input.waveId)
      .get();
    if (!snap.exists) {
      throw new RideDomainError('INVITE_NOT_FOUND', 404, 'Invite not found.');
    }
    const wave = snap.data() as DispatchWaveDoc;
    if (wave.rideId !== input.rideId) {
      throw new RideDomainError('INVITE_NOT_FOUND', 404, 'Invite not found.');
    }
    if (!(wave.driverIds ?? []).includes(input.caller.uid)) {
      throw new RideDomainError(
        'FORBIDDEN',
        403,
        'This invitation belongs to another driver.',
      );
    }
    return wave;
  }

  private acceptedResponse(
    rideId: string,
    wave: DispatchWaveDoc,
    offerId: string,
  ): { httpStatus: number; body: unknown } {
    return {
      httpStatus: 200,
      body: {
        data: {
          rideId,
          waveId: wave.waveId,
          response: 'ACCEPTED' as InviteResponseKind,
          offerId,
        },
      },
    };
  }
}
