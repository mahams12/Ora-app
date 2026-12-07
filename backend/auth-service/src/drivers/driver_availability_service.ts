import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedCaller } from '../types';
import {
  isDeliveryEligible,
  isDriverApproved,
  loadActor,
  type EligibleActor,
} from '../rides/eligibility';
import { RideDomainError } from '../rides/types';
import type { GeoProjectionService } from '../geo/geo_projection';
import {
  DriverDomainError,
  type AvailabilityState,
  type DriverAvailabilitySnapshot,
} from './types';

const DRIVERS = 'drivers';

/**
 * N1 — durable driver availability.
 * N2C — on go-offline, best-effort geo-store removal (non-authoritative).
 *
 * Authority:
 * - Firestore `drivers/{driverId}.availabilityState` (schema: offline | online)
 * - Approval gate via `users/{uid}` (existing loadActor / driverStatus)
 */
export class DriverAvailabilityService {
  constructor(
    private readonly db: Firestore,
    private readonly geoProjection: GeoProjectionService | null = null,
    /**
     * Same-process hook fired after each durable availability transition —
     * used to invalidate the location-update eligibility cache so toggles
     * take effect immediately rather than at cache TTL expiry.
     */
    private readonly onAvailabilityTransition?: (
      driverId: string,
      state: AvailabilityState,
    ) => void,
  ) {}

  async goOnline(input: {
    caller: AuthenticatedCaller;
  }): Promise<{ httpStatus: number; body: { data: DriverAvailabilitySnapshot } }> {
    const actor = await this.loadApprovedDriver(input.caller.uid);
    const snapshot = await this.transition(actor.uid, 'online');
    this.onAvailabilityTransition?.(actor.uid, 'online');
    return { httpStatus: 200, body: { data: snapshot } };
  }

  /** Read current durable availability (app restart state restore). */
  async getStatus(input: {
    caller: AuthenticatedCaller;
  }): Promise<{ httpStatus: number; body: { data: DriverAvailabilitySnapshot } }> {
    const actor = await this.loadApprovedDriver(input.caller.uid);
    const snap = await this.db.collection(DRIVERS).doc(actor.uid).get();
    const state: AvailabilityState =
      snap.exists && snap.data()?.availabilityState === 'online'
        ? 'online'
        : 'offline';
    return {
      httpStatus: 200,
      body: { data: { driverId: actor.uid, availabilityState: state } },
    };
  }

  async goOffline(input: {
    caller: AuthenticatedCaller;
    requestId?: string;
  }): Promise<{ httpStatus: number; body: { data: DriverAvailabilitySnapshot } }> {
    const actor = await this.loadApprovedDriver(input.caller.uid);
    const homeCity = await this.readHomeCity(actor.uid);
    const snapshot = await this.transition(actor.uid, 'offline');
    if (this.geoProjection) {
      await this.geoProjection.removeDriverOnOffline({
        driverId: actor.uid,
        homeCity,
        requestId: input.requestId,
      });
    }
    this.onAvailabilityTransition?.(actor.uid, 'offline');
    return { httpStatus: 200, body: { data: snapshot } };
  }

  private async readHomeCity(driverId: string): Promise<unknown> {
    const snap = await this.db.collection(DRIVERS).doc(driverId).get();
    return snap.exists ? (snap.data() ?? {}).homeCity : undefined;
  }

  private async loadApprovedDriver(uid: string): Promise<EligibleActor> {
    let actor: EligibleActor;
    try {
      actor = await loadActor(this.db, uid);
    } catch (err) {
      if (err instanceof RideDomainError) {
        throw new DriverDomainError(err.code, err.httpStatus, err.message);
      }
      throw err;
    }
    if (!isDeliveryEligible(actor)) {
      throw new DriverDomainError(
        'DRIVER_NOT_APPROVED',
        403,
        'Driver or logistics partner must be approved to change availability.',
      );
    }
    // Operating roles are mutually exclusive — an account holding BOTH
    // driver and cargo approvals without an explicit operatingRole cannot
    // go online until it selects one via POST /v1/auth/operating-role, and
    // an explicit role whose approval was later revoked cannot go online
    // under the other (inert) approval either.
    const roleHoldsApproval =
      actor.operatingRole === 'driver'
        ? isDriverApproved(actor)
        : actor.operatingRole === 'logistics_partner'
          ? actor.cargoApproved
          : false;
    if (!roleHoldsApproval) {
      throw new DriverDomainError(
        actor.operatingRole === null
          ? 'OPERATING_ROLE_REQUIRED'
          : 'DRIVER_NOT_APPROVED',
        actor.operatingRole === null ? 409 : 403,
        actor.operatingRole === null
          ? 'This account holds both driver and logistics partner ' +
              'approvals. Select an operating role before going online.'
          : 'Driver or logistics partner must be approved to change ' +
              'availability.',
      );
    }
    return actor;
  }

  /**
   * Transactional upsert of `drivers/{driverId}.availabilityState`.
   * Missing doc is treated as offline. Already-at-target is an idempotent no-op.
   */
  private async transition(
    driverId: string,
    target: AvailabilityState,
  ): Promise<DriverAvailabilitySnapshot> {
    const nowIso = new Date().toISOString();
    return this.db.runTransaction(async (tx) => {
      const ref = this.db.collection(DRIVERS).doc(driverId);
      const snap = await tx.get(ref);
      const existing = snap.exists ? (snap.data() ?? {}) : null;
      const current: AvailabilityState =
        existing && existing.availabilityState === 'online'
          ? 'online'
          : 'offline';

      if (current === target && existing) {
        return {
          driverId,
          availabilityState: current,
        };
      }

      if (existing) {
        const patch: Record<string, unknown> = {
          availabilityState: target,
          updatedAt: nowIso,
        };
        if (target === 'online') {
          patch.lastOnlineAt = nowIso;
        }
        tx.update(ref, patch);
      } else {
        const created: Record<string, unknown> = {
          driverId,
          userId: driverId,
          availabilityState: target,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        if (target === 'online') {
          created.lastOnlineAt = nowIso;
        }
        tx.set(ref, created);
      }

      return {
        driverId,
        availabilityState: target,
      };
    });
  }
}
