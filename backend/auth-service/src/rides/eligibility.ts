import type { Firestore } from 'firebase-admin/firestore';
import type { OperatingRole } from '../types';
import { RideDomainError } from './types';
import {
  cargoPartnerCapacityKg,
  cargoPartnerClass,
  type CargoPartnerClass,
} from './vehicle_matching';

export interface EligibleActor {
  uid: string;
  role: string;
  driverStatus: string;
  /** users/{uid}.vendorApplications.cargo.status === 'approved'. */
  cargoApproved: boolean;
  /**
   * Logistics partner's registered vehicle — raw
   * `vendorApplications.cargo.details.vehicleType` from the cargo
   * application. Null when absent; mapped to a move vehicle class by
   * [moveVehicleFromCargoType] in rides/types.
   */
  cargoVehicleType: string | null;
  /**
   * Logistics partner class resolved from `details.vehicleType` (or a
   * canonical `details.vehicleClass`/`vehicleGroup`) via the centralized
   * matching matrix — null when unregistered/unknown (fail closed).
   */
  cargoPartnerClass: CargoPartnerClass | null;
  /**
   * Verified load capacity in kg (`details.capacityKg` or parsed
   * `loadCapacity`/`vehicleCapacity`). Null when missing/unparseable —
   * move offers must fail closed on null.
   */
  cargoCapacityKg: number | null;
  /**
   * Resolved operating role — explicit `users/{uid}.operatingRole` when
   * present, otherwise derived: 'driver' when only the driver approval is
   * held, 'logistics_partner' when only the cargo approval is held, and
   * null when both approvals coexist without an explicit choice (legacy
   * dual-approved accounts must select via POST /v1/auth/operating-role).
   */
  operatingRole: OperatingRole | null;
  isActive: boolean;
  banned: boolean;
}

/** users/{uid}.role==='driver' && driverStatus==='approved' on a raw doc. */
export function driverApprovedFromDoc(
  userDoc: Record<string, unknown> | null | undefined,
): boolean {
  return (
    userDoc?.['role'] === 'driver' && userDoc?.['driverStatus'] === 'approved'
  );
}

/** users/{uid}.vendorApplications.cargo.status==='approved' on a raw doc. */
export function cargoApprovedFromDoc(
  userDoc: Record<string, unknown> | null | undefined,
): boolean {
  const apps = userDoc?.['vendorApplications'];
  if (apps == null || typeof apps !== 'object') return false;
  const cargo = (apps as Record<string, unknown>)['cargo'];
  if (cargo == null || typeof cargo !== 'object') return false;
  return (cargo as Record<string, unknown>)['status'] === 'approved';
}

/**
 * Resolve the single operating role for a raw users/{uid} doc — explicit
 * `operatingRole` wins; otherwise derived from which operating approval is
 * held. Returns null when the account holds both approvals without an
 * explicit choice (ambiguous legacy state) or no operating approval.
 */
export function resolveOperatingRoleFromDoc(
  userDoc: Record<string, unknown> | null | undefined,
): OperatingRole | null {
  const explicit = userDoc?.['operatingRole'];
  if (explicit === 'driver' || explicit === 'logistics_partner') {
    return explicit;
  }
  const driverOk = driverApprovedFromDoc(userDoc);
  const cargoOk = cargoApprovedFromDoc(userDoc);
  if (driverOk && !cargoOk) return 'driver';
  if (cargoOk && !driverOk) return 'logistics_partner';
  return null;
}

/**
 * Phase 2E eligibility: users/{uid} must be active, not banned.
 * Drivers require role=driver and driverStatus=approved.
 * No geo-store/dispatch membership yet — stub boundary only.
 */
export async function loadActor(
  db: Firestore,
  uid: string,
): Promise<EligibleActor> {
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new RideDomainError(
      'FORBIDDEN',
      403,
      'User profile does not exist. Call POST /v1/auth/register.',
    );
  }
  const data = snap.data() ?? {};
  const apps = (data.vendorApplications ?? {}) as Record<string, unknown>;
  const cargoApp = (apps['cargo'] ?? {}) as Record<string, unknown>;
  const cargoDetails = (cargoApp['details'] ?? {}) as Record<string, unknown>;
  const actor: EligibleActor = {
    uid,
    role: typeof data.role === 'string' ? data.role : 'passenger',
    driverStatus:
      typeof data.driverStatus === 'string' ? data.driverStatus : 'none',
    cargoApproved: cargoApp['status'] === 'approved',
    cargoVehicleType:
      typeof cargoDetails['vehicleType'] === 'string'
        ? cargoDetails['vehicleType']
        : null,
    cargoPartnerClass: cargoPartnerClass(data),
    cargoCapacityKg: cargoPartnerCapacityKg(data),
    operatingRole: resolveOperatingRoleFromDoc(data),
    isActive: data.isActive !== false,
    banned: data.banned === true,
  };

  if (!actor.isActive || actor.banned) {
    throw new RideDomainError(
      'ACCOUNT_DISABLED',
      403,
      'This account is disabled.',
    );
  }
  return actor;
}

export function assertPassenger(actor: EligibleActor): void {
  // Passengers may also have driver capability later; for create-ride any
  // non-banned active user may act as passenger (Phase 2E).
  void actor;
}

export function assertDriverEligible(actor: EligibleActor): void {
  if (actor.role !== 'driver' || actor.driverStatus !== 'approved') {
    throw new RideDomainError(
      'DRIVER_NOT_ELIGIBLE',
      403,
      'Driver is not approved to offer on rides.',
    );
  }
}

/**
 * Delivery-pipeline eligibility — approved drivers OR approved logistics
 * (cargo) partners. A cargo approval never grants driver capability and a
 * driver approval never grants the logistics dashboard; this gate only
 * decides who may see/accept realtime delivery-style work.
 */
export function isDeliveryEligible(actor: EligibleActor): boolean {
  return (
    (actor.role === 'driver' && actor.driverStatus === 'approved') ||
    actor.cargoApproved
  );
}

export function assertDeliveryEligible(actor: EligibleActor): void {
  if (!isDeliveryEligible(actor)) {
    throw new RideDomainError(
      'DRIVER_NOT_ELIGIBLE',
      403,
      'Driver or logistics partner is not approved to offer on rides.',
    );
  }
}

/** Approved normal driver (role=driver, driverStatus=approved). */
export function isDriverApproved(actor: EligibleActor): boolean {
  return actor.role === 'driver' && actor.driverStatus === 'approved';
}

/**
 * Service-scoped eligibility — the three business systems are strictly
 * separated by operating role:
 * - `move` (Logistics) → approved cargo partners operating as
 *   'logistics_partner' only
 * - `courier`, `ride`, `intercity`, `buy_deliver` (Driver products) →
 *   approved drivers operating as 'driver' only
 *
 * [isDeliveryEligible] remains the presence-layer gate (who may hold geo
 * presence / device tokens); this predicate is the matching-layer gate
 * (who may see, be invited to, offer on, or accept a given request).
 */
export function canServeServiceType(
  actor: EligibleActor,
  serviceType: string,
): boolean {
  if (serviceType === 'move') {
    return (
      actor.cargoApproved && actor.operatingRole === 'logistics_partner'
    );
  }
  return isDriverApproved(actor) && actor.operatingRole === 'driver';
}

export function assertCanServeServiceType(
  actor: EligibleActor,
  serviceType: string,
): void {
  if (canServeServiceType(actor, serviceType)) return;
  const message =
    serviceType === 'move'
      ? 'Only an approved logistics partner can offer on cargo requests.'
      : 'Driver is not approved to offer on this request.';
  throw new RideDomainError('DRIVER_NOT_ELIGIBLE', 403, message);
}
