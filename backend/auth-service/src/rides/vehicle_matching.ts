/**
 * Centralized vehicle-category matching + cargo capacity eligibility.
 *
 * Single source of truth reused by every enforcement point:
 *   1. Dispatch wave candidate selection (dispatch_wave_service.ts)
 *   2. Open Requests discovery (ride_service.listOpenRides)
 *   3. Offer submission (ride_service.submitOffer)
 *   4. Final booking acceptance (ride_service.selectOffer)
 *
 * Scope:
 * - `serviceType === 'ride'` — driver ride-category matrix (bike/rickshaw/
 *   mini/AC/premium/business). Courier, buy_deliver and intercity are
 *   deliberately untouched: courier keeps its own courierVehicle matching
 *   and the delivery services keep their existing behaviour.
 * - `serviceType === 'move'` — logistics partner class matrix + verified
 *   load-capacity check + trailer concurrent-job cap.
 *
 * Fail-closed everywhere: unknown driver categories, unknown partner
 * vehicle types, missing/unparseable capacity and missing cargo weight all
 * resolve to "not eligible" — never silently mapped to an allowed class.
 */

import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { RideDomainError, type MoveVehicle } from './types';

// ---------------------------------------------------------------------------
// Rides — driver vehicle class → request category matrix
// ---------------------------------------------------------------------------

/**
 * Canonical driver ride classes — the same ids used by driver onboarding
 * (`DRIVER_VEHICLE_CATEGORIES`) and the passenger booking catalogue.
 */
export const DRIVER_RIDE_CLASSES = [
  'zip',
  'trio',
  'easy',
  'breeze',
  'premium',
  'executive',
] as const;
export type DriverRideClass = (typeof DRIVER_RIDE_CLASSES)[number];

/**
 * Approved matching matrix (driver class → request categories it may serve):
 * - Bike (zip)            → Bike requests only
 * - Rickshaw (trio)       → Rickshaw requests only
 * - Mini (easy)           → Mini + AC
 * - AC (breeze)           → AC + Premium
 * - Premium               → Premium + AC
 * - Business (executive)  → Business Class only
 */
const RIDE_CLASS_ALLOWED_CATEGORIES: Record<
  DriverRideClass,
  readonly string[]
> = {
  zip: ['zip'],
  trio: ['trio'],
  easy: ['easy', 'breeze'],
  breeze: ['breeze', 'premium'],
  premium: ['premium', 'breeze'],
  executive: ['executive'],
};

function isDriverRideClass(value: unknown): value is DriverRideClass {
  return (
    typeof value === 'string' &&
    (DRIVER_RIDE_CLASSES as readonly string[]).includes(value)
  );
}

/**
 * Driver's ride vehicle class from `drivers/{uid}` — `vehicle.category`
 * (onboarding shape) then a literal `vehicle.type` carrying a canonical
 * class id (seed/legacy shape). Unknown/missing → null (ineligible).
 */
export function driverRideClass(
  driverDoc: Record<string, unknown> | null | undefined,
): DriverRideClass | null {
  const vehicle = driverDoc?.['vehicle'];
  if (vehicle == null || typeof vehicle !== 'object') return null;
  const v = vehicle as Record<string, unknown>;
  if (isDriverRideClass(v['category'])) return v['category'];
  if (isDriverRideClass(v['type'])) return v['type'];
  return null;
}

/** May a driver of [driverClass] serve a ride request of [requestCategory]? */
export function rideCategoryServedByDriver(
  driverClass: DriverRideClass | null,
  requestCategory: string,
): boolean {
  if (driverClass == null) return false;
  return RIDE_CLASS_ALLOWED_CATEGORIES[driverClass].includes(requestCategory);
}

// ---------------------------------------------------------------------------
// Logistics — partner vehicle class → move request category matrix
// ---------------------------------------------------------------------------

/**
 * Canonical logistics partner classes — aligned with the marketplace
 * catalogue logistics vehicle groups. `three_wheeler` exists as a partner
 * class even though the approved matrix lists it only as a request
 * category: a partner who registers a loader rickshaw serves three-wheeler
 * requests only (fail-safe default, never widened silently).
 */
export const CARGO_PARTNER_CLASSES = [
  'bikes',
  'three_wheeler',
  'pickups',
  'vans',
  'trucks',
  'trailers',
  'specialized',
  'freight',
] as const;
export type CargoPartnerClass = (typeof CARGO_PARTNER_CLASSES)[number];

/**
 * Approved partner-class → request-category matrix, expressed against the
 * canonical backend move classes (`ride.category`). The request side only
 * distinguishes the four MOVE_VEHICLES classes; finer catalogue groups
 * (bikes/three_wheeler → move_loader, trailers/specialized/freight →
 * move_truck) collapse onto them, which is why `specialized` and `freight`
 * partners currently match nothing — their dedicated request categories do
 * not exist server-side yet. They fail closed rather than mis-serving.
 *
 * - Bikes & Two-Wheelers      → move_loader (bikes + three-wheeler requests)
 * - Three-Wheelers            → move_loader
 * - Pickups & Light Commercial→ move_pickup + move_van
 * - Vans & Mini Trucks        → move_van + move_truck
 * - Medium & Heavy Trucks     → move_truck + move_van
 * - Trailers & Containers     → move_van + move_truck (above pickup level),
 *                              subject to capacity + concurrent-job cap
 * - Specialized               → (no compatible request category yet)
 * - Air/Rail & Sea Freight    → (no compatible request category yet)
 */
const PARTNER_ALLOWED_MOVE_CATEGORIES: Record<
  CargoPartnerClass,
  readonly MoveVehicle[]
> = {
  bikes: ['move_loader'],
  three_wheeler: ['move_loader'],
  pickups: ['move_pickup', 'move_van'],
  vans: ['move_van', 'move_truck'],
  trucks: ['move_truck', 'move_van'],
  trailers: ['move_van', 'move_truck'],
  specialized: [],
  freight: [],
};

/**
 * `details.vehicleType` (display label, canonical class id or common fleet
 * alias) → partner class. Case-insensitive exact match only — unknown
 * values yield null, never a guessed class.
 */
const VEHICLE_TYPE_TO_PARTNER_CLASS: Record<string, CargoPartnerClass> = {
  // bikes — Bikes & Two-Wheelers
  bikes: 'bikes',
  'bikes & two-wheelers': 'bikes',
  'bikes and two-wheelers': 'bikes',
  bicycle: 'bikes',
  motorcycles: 'bikes',
  motorcycle: 'bikes',
  bike: 'bikes',
  'two wheeler': 'bikes',
  'two-wheeler': 'bikes',
  'two wheelers': 'bikes',
  scooter: 'bikes',
  // three_wheeler
  'three_wheeler': 'three_wheeler',
  'three wheelers': 'three_wheeler',
  'three-wheeler': 'three_wheeler',
  'loader rickshaw': 'three_wheeler',
  'cargo rickshaw': 'three_wheeler',
  loader: 'three_wheeler',
  qingqi: 'three_wheeler',
  chingchi: 'three_wheeler',
  'auto rickshaw': 'three_wheeler',
  // pickups — Pickups & Light Commercial
  pickups: 'pickups',
  'pickups & light commercial': 'pickups',
  'pickups and light commercial': 'pickups',
  pickup: 'pickups',
  'cabin pickup': 'pickups',
  'single cabin pickup': 'pickups',
  'double cabin pickup': 'pickups',
  'small / medium pickup': 'pickups',
  'small medium pickup': 'pickups',
  shehzore: 'pickups',
  shahzore: 'pickups',
  ravi: 'pickups',
  'suzuki ravi': 'pickups',
  'mazda truck': 'pickups',
  'light commercial': 'pickups',
  // vans — Vans & Mini Trucks
  vans: 'vans',
  'vans & mini trucks': 'vans',
  'vans and mini trucks': 'vans',
  van: 'vans',
  'cargo van': 'vans',
  'small / large cargo van': 'vans',
  'high-roof van': 'vans',
  'covered delivery van': 'vans',
  hiace: 'vans',
  tempo: 'vans',
  'mini truck': 'vans',
  // trucks — Medium & Heavy Trucks
  trucks: 'trucks',
  'medium & heavy trucks': 'trucks',
  'medium and heavy trucks': 'trucks',
  truck: 'trucks',
  lorry: 'trucks',
  'truck / lorry': 'trucks',
  'medium truck': 'trucks',
  'heavy truck': 'trucks',
  // trailers — Trailers & Containers
  trailers: 'trailers',
  'trailers & containers': 'trailers',
  'trailers and containers': 'trailers',
  trailer: 'trailers',
  container: 'trailers',
  'container truck': 'trailers',
  'semi trailer': 'trailers',
  'low loader': 'trailers',
  // specialized — Specialized Vehicles & Machinery
  specialized: 'specialized',
  'specialized vehicles & machinery': 'specialized',
  'specialized vehicles and machinery': 'specialized',
  machinery: 'specialized',
  crane: 'specialized',
  forklift: 'specialized',
  'concrete mixer': 'specialized',
  // freight — Air/Rail & Sea Freight
  freight: 'freight',
  'air/rail & sea freight': 'freight',
  'air rail & sea freight': 'freight',
  'air freight': 'freight',
  'rail freight': 'freight',
  'sea freight': 'freight',
};

/**
 * Map a cargo-partner `details.vehicleType` value to its partner class —
 * case-insensitive; null/unknown values yield null (fail closed).
 */
export function cargoPartnerClassFromVehicleType(
  vehicleType: string | null | undefined,
): CargoPartnerClass | null {
  if (vehicleType == null) return null;
  const normalized = vehicleType.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;
  return VEHICLE_TYPE_TO_PARTNER_CLASS[normalized] ?? null;
}

/**
 * Partner class of a users/{uid} doc — reads
 * `vendorApplications.cargo.details.vehicleType`. A canonical
 * `details.vehicleClass`/`details.vehicleGroup` value (catalogue group id)
 * takes precedence when present so future registrations can declare the
 * class directly; it must still be a known class id.
 */
export function cargoPartnerClass(
  userDoc: Record<string, unknown> | null | undefined,
): CargoPartnerClass | null {
  const apps = userDoc?.['vendorApplications'];
  if (apps == null || typeof apps !== 'object') return null;
  const cargo = (apps as Record<string, unknown>)['cargo'];
  if (cargo == null || typeof cargo !== 'object') return null;
  const details = (cargo as Record<string, unknown>)['details'];
  if (details == null || typeof details !== 'object') return null;
  const d = details as Record<string, unknown>;
  for (const key of ['vehicleClass', 'vehicleGroup']) {
    const raw = d[key];
    if (typeof raw === 'string') {
      const normalized = raw.trim().toLowerCase();
      if (
        (CARGO_PARTNER_CLASSES as readonly string[]).includes(normalized)
      ) {
        return normalized as CargoPartnerClass;
      }
    }
  }
  return cargoPartnerClassFromVehicleType(
    typeof d['vehicleType'] === 'string' ? d['vehicleType'] : null,
  );
}

/** May a partner of [partnerClass] serve a move request of [category]? */
export function cargoPartnerServesMoveCategory(
  partnerClass: CargoPartnerClass | null,
  category: string,
): boolean {
  if (partnerClass == null) return false;
  // Unknown request categories simply aren't in the allowed list — the
  // matrix lookup fails closed without any special-casing.
  return (
    PARTNER_ALLOWED_MOVE_CATEGORIES[partnerClass] as readonly string[]
  ).includes(category);
}

// ---------------------------------------------------------------------------
// Logistics — registered load capacity vs cargo weight
// ---------------------------------------------------------------------------

const KG_PER_TON = 1000;

/**
 * Parse a partner's declared load capacity (kg). Accepts:
 *  - `details.capacityKg` — canonical numeric field (kg, > 0)
 *  - `details.loadCapacity` / `details.vehicleCapacity` — the display
 *    strings collected by cargo registration ('Under 1 ton',
 *    '1 – 3 tons', '500kg', '10+ tons', …). Ranges resolve to their upper
 *    bound; 'under X' resolves to X; 'X+' resolves to X (guaranteed floor).
 *
 * Returns null when missing or unparseable — callers must fail closed.
 */
export function cargoPartnerCapacityKg(
  userDoc: Record<string, unknown> | null | undefined,
): number | null {
  const apps = userDoc?.['vendorApplications'];
  if (apps == null || typeof apps !== 'object') return null;
  const cargo = (apps as Record<string, unknown>)['cargo'];
  if (cargo == null || typeof cargo !== 'object') return null;
  const details = (cargo as Record<string, unknown>)['details'];
  if (details == null || typeof details !== 'object') return null;
  const d = details as Record<string, unknown>;

  const numeric = d['capacityKg'];
  if (typeof numeric === 'number' && Number.isFinite(numeric) && numeric > 0) {
    return numeric;
  }

  const raw =
    typeof d['loadCapacity'] === 'string'
      ? d['loadCapacity']
      : typeof d['vehicleCapacity'] === 'string'
        ? d['vehicleCapacity']
        : null;
  if (raw == null) return null;
  return parseCapacityStringToKg(raw);
}

/** Parse capacity display strings to kg (upper bound of declared range). */
export function parseCapacityStringToKg(raw: string): number | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;

  // "under 1 ton" / "below 500 kg" → the stated ceiling.
  const under = /(?:under|below|upto|up to)\s+([\d.,]+)\s*(kg|kgs|kilogram|kilograms|ton|tons|t)?/.exec(
    text,
  );
  if (under) {
    return toKg(Number(under[1].replace(/,/g, '')), under[2]);
  }

  // "10+ tons" → guaranteed floor.
  const plus = /([\d.,]+)\s*\+\s*(kg|kgs|kilogram|kilograms|ton|tons|t)?/.exec(
    text,
  );
  if (plus) {
    return toKg(Number(plus[1].replace(/,/g, '')), plus[2]);
  }

  // Ranges "1 – 3 tons", "1-3 tons", "1 to 3 tons" → upper bound.
  const range = /([\d.,]+)\s*(?:-|–|—|to)\s*([\d.,]+)\s*(kg|kgs|kilogram|kilograms|ton|tons|t)?/.exec(
    text,
  );
  if (range) {
    return toKg(Number(range[2].replace(/,/g, '')), range[3]);
  }

  // Single value "500kg", "2 tons", "1.5 ton".
  const single = /([\d.,]+)\s*(kg|kgs|kilogram|kilograms|ton|tons|t)\b/.exec(
    text,
  );
  if (single) {
    return toKg(Number(single[1].replace(/,/g, '')), single[2]);
  }
  // Bare number — treat as kg only when explicitly small? Ambiguous →
  // fail closed rather than guess tons vs kg.
  return null;
}

function toKg(value: number, unit: string | undefined): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const u = (unit ?? 'kg').toLowerCase();
  if (u.startsWith('t')) return value * KG_PER_TON;
  return value;
}

/** Request weight (kg) must be present and ≤ partner capacity. */
export function cargoWeightWithinCapacity(
  capacityKg: number | null,
  weightKg: number | null | undefined,
): boolean {
  if (capacityKg == null) return false;
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) {
    return false;
  }
  return weightKg > 0 && weightKg <= capacityKg;
}

// ---------------------------------------------------------------------------
// Trailers & Containers — concurrent active-job cap
// ---------------------------------------------------------------------------

/** Max simultaneously active bookings for a trailers partner. */
export const TRAILER_PARTNER_MAX_ACTIVE = 4;

/**
 * Ride states that occupy a partner capacity slot. Terminal/releasing
 * states (RIDE_COMPLETED, RETURNED, RIDE_CLOSED, CANCELLED, EXPIRED,
 * NO_SHOW) are excluded, so capacity frees automatically when a booking
 * reaches a terminal state — no decrement bookkeeping required.
 */
export const CAPACITY_ACTIVE_STATES = [
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'DELIVERY_FAILED',
  'RETURNING',
] as const;

/** Lock doc per partner — written inside the assignment transaction so
 * concurrent acceptances serialize on it (Firestore tx read-write
 * conflict → retry → fresh active-count). */
export const PARTNER_JOB_LOCKS = 'partnerJobLocks';

export function partnerJobLockRef(db: Firestore, uid: string) {
  return db.collection(PARTNER_JOB_LOCKS).doc(uid);
}

export function isTrailerPartnerClass(
  partnerClass: CargoPartnerClass | null,
): boolean {
  return partnerClass === 'trailers';
}

/**
 * Atomic trailer-capacity gate. MUST be called inside the assignment
 * transaction BEFORE any writes: reads the partner lock doc + counts
 * active assigned rides; throws when the cap is reached. Returns true when
 * the caller must write the lock doc at the end of the transaction (the
 * write is what serializes concurrent acceptances).
 */
export async function assertTrailerCapacityInsideTx(
  db: Firestore,
  tx: Transaction,
  partnerUid: string,
  partnerClass: CargoPartnerClass | null,
): Promise<boolean> {
  if (!isTrailerPartnerClass(partnerClass)) return false;

  const lockRef = partnerJobLockRef(db, partnerUid);
  // Read the lock doc unconditionally — the later tx.set on it is what
  // forces Firestore to serialize concurrent assignment transactions.
  await tx.get(lockRef);
  const activeSnap = await tx.get(
    db
      .collection('rides')
      .where('assignedDriverId', '==', partnerUid)
      .where('state', 'in', [...CAPACITY_ACTIVE_STATES]),
  );
  if (activeSnap.size >= TRAILER_PARTNER_MAX_ACTIVE) {
    throw new RideDomainError(
      'JOB_LIMIT_REACHED',
      409,
      `Trailers & Containers partners can hold at most ${TRAILER_PARTNER_MAX_ACTIVE} active jobs.`,
    );
  }
  return true;
}

/** Write the partner lock doc — call at the END of the transaction, after
 * all reads, alongside the other writes. */
export function writePartnerJobLockTx(
  tx: Transaction,
  db: Firestore,
  partnerUid: string,
  nowIso: string,
): void {
  tx.set(partnerJobLockRef(db, partnerUid), {
    partnerId: partnerUid,
    updatedAt: nowIso,
  });
}

/**
 * Advisory (non-authoritative) trailer-capacity pre-check for offer
 * submission — same count, no lock write. The authoritative gate runs
 * again inside selectOffer's transaction.
 */
export async function trailerCapacityAvailable(
  db: Firestore,
  partnerUid: string,
  partnerClass: CargoPartnerClass | null,
): Promise<boolean> {
  if (!isTrailerPartnerClass(partnerClass)) return true;
  const snap = await db
    .collection('rides')
    .where('assignedDriverId', '==', partnerUid)
    .where('state', 'in', [...CAPACITY_ACTIVE_STATES])
    .get();
  return snap.size < TRAILER_PARTNER_MAX_ACTIVE;
}
