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
import {
  RideDomainError,
  moveRequestGroups,
  type MoveRequestGroup,
} from './types';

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
  'six_seater',
  'seven_seater',
  'van',
  'bus',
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
 * - 6-Seater / 7-Seater / Van → pooled group-coverage: any of the three
 *   classes may serve a request for any of the three categories (the
 *   sizes overlap enough that passengers accept cross-class offers)
 * - Bus                   → Bus requests only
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
  six_seater: ['six_seater', 'seven_seater', 'van'],
  seven_seater: ['six_seater', 'seven_seater', 'van'],
  van: ['six_seater', 'seven_seater', 'van'],
  bus: ['bus'],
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

/**
 * Women-Only — the driver's `drivers/{uid}.womenOnly` flag, written by
 * admin verification (Edit Driver → Women-only). Anything other than a
 * literal `true` counts as not flagged — fail closed.
 */
export function driverIsWomenOnly(
  driverDoc: Record<string, unknown> | null | undefined,
): boolean {
  return driverDoc?.['womenOnly'] === true;
}

/** May a driver of [driverClass] serve a ride request of [requestCategory]? */
export function rideCategoryServedByDriver(
  driverClass: DriverRideClass | null,
  requestCategory: string,
): boolean {
  if (driverClass == null) return false;
  return RIDE_CLASS_ALLOWED_CATEGORIES[driverClass].includes(requestCategory);
}

/**
 * Passenger-count ceiling per request category — larger vehicles legitimately
 * carry more than the legacy 6-seat cap. Unknown categories keep the legacy
 * default so existing classes never loosen silently.
 */
const MAX_PASSENGERS_BY_CATEGORY: Record<string, number> = {
  six_seater: 6,
  seven_seater: 7,
  van: 15,
  bus: 40,
};
const DEFAULT_MAX_PASSENGERS = 6;

export function maxPassengersForCategory(category: string): number {
  return MAX_PASSENGERS_BY_CATEGORY[category] ?? DEFAULT_MAX_PASSENGERS;
}

// ---------------------------------------------------------------------------
// Logistics — partner vehicle class → move request category matrix
// ---------------------------------------------------------------------------

/**
 * Canonical logistics partner classes — aligned with the marketplace
 * catalogue logistics vehicle groups. `three_wheeler` exists as a partner
 * class even though the approved matrix lists it as both a partner
 * class and a request category: a partner who registers a loader
 * rickshaw serves bikes + three-wheeler requests per the final matrix.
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
 * Approved partner-class → request-group matrix, expressed against the
 * canonical catalogue group ids (`MOVE_REQUEST_GROUPS`). Request
 * categories are resolved through [moveRequestGroups], so legacy
 * `move_*` categories keep their historical coverage instead of being
 * reinterpreted.
 *
 * FINAL APPROVED MATRIX (single source of truth):
 * - Bikes & Two-Wheelers       → bikes + three_wheeler
 * - Three-Wheelers             → bikes + three_wheeler
 * - Pickup & Light Container   → pickups + three_wheeler
 * - Vans & Mini Trucks         → vans + pickups
 * - Medium & Heavy Trucks      → trucks + vans + pickups
 * - Trailers & Containers      → trailers + trucks + vans + pickups,
 *                                subject to capacity + the 4-job cap
 * - Specialized Vehicles       → specialized only
 * - Air/Rail & Sea Freight     → freight + the per-mode request
 *                                categories (freight_air / freight_rail /
 *                                freight_sea)
 */
const PARTNER_ALLOWED_MOVE_GROUPS: Record<
  CargoPartnerClass,
  readonly MoveRequestGroup[]
> = {
  bikes: ['bikes', 'three_wheeler'],
  three_wheeler: ['bikes', 'three_wheeler'],
  pickups: ['pickups', 'three_wheeler'],
  vans: ['vans', 'pickups'],
  trucks: ['trucks', 'vans', 'pickups'],
  trailers: ['trailers', 'trucks', 'vans', 'pickups'],
  specialized: ['specialized'],
  freight: ['freight', 'freight_air', 'freight_rail', 'freight_sea'],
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
  // Catalogue type ids (catalogue_v1.json logistics groups) — partners may
  // register either the group name or a specific vehicle type id.
  cargo_aircraft: 'freight',
  cargo_helicopter: 'freight',
  freight_train: 'freight',
  cargo_ship: 'freight',
  inland_vessel: 'freight',
  // specialized — catalogue type ids
  dumper_tipper: 'specialized',
  dump_truck: 'specialized',
  concrete_mixer: 'specialized',
  mobile_crane: 'specialized',
  recovery_towing: 'specialized',
  car_carrier: 'specialized',
  machinery_transporter: 'specialized',
  water_fuel_tanker: 'specialized',
  livestock_refrigerated: 'specialized',
  garbage_vehicle: 'specialized',
  // bikes / three_wheeler / pickups / vans / trucks / trailers — catalogue
  // type ids so every selectable catalogue vehicle resolves to its group.
  // (bicycle/motorcycle already mapped above.)
  loader_rickshaw: 'three_wheeler',
  qingqi_loader: 'three_wheeler',
  suzuki_ravi: 'pickups',
  cabin_pickup: 'pickups',
  small_medium_pickup: 'pickups',
  mazda_truck: 'pickups',
  cargo_van: 'vans',
  high_roof_van: 'vans',
  mini_truck: 'vans',
  covered_delivery_van: 'vans',
  refrigerated_van: 'vans',
  passenger_cargo_van: 'vans',
  truck_6_8_10: 'trucks',
  truck_12_14_16: 'trucks',
  heavy_duty_truck: 'trucks',
  open_covered_truck: 'trucks',
  flatbed_truck: 'trucks',
  container_20_40: 'trailers',
  high_cube_container: 'trailers',
  flatbed_lowbed_trailer: 'trailers',
  extendable_skeletal_trailer: 'trailers',
  curtain_side_trailer: 'trailers',
  refrigerated_trailer: 'trailers',
  tanker_trailer: 'trailers',
};

/** Separator-insensitive lookup — 'cargo_ship', 'Cargo Ship' and
 * 'cargo-ship' all resolve identically. */
const VEHICLE_TYPE_LOOKUP: Record<string, CargoPartnerClass> = {};
for (const [key, cls] of Object.entries(VEHICLE_TYPE_TO_PARTNER_CLASS)) {
  VEHICLE_TYPE_LOOKUP[key.trim().toLowerCase().replace(/[\s\-_]+/g, ' ')] = cls;
}

/**
 * Map a cargo-partner `details.vehicleType` value to its partner class —
 * case/separator-insensitive; null/unknown values yield null (fail closed).
 */
export function cargoPartnerClassFromVehicleType(
  vehicleType: string | null | undefined,
): CargoPartnerClass | null {
  if (vehicleType == null) return null;
  const normalized = vehicleType
    .trim()
    .toLowerCase()
    .replace(/[\s\-_]+/g, ' ');
  if (!normalized) return null;
  return VEHICLE_TYPE_LOOKUP[normalized] ?? null;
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

/**
 * May a partner of [partnerClass] serve a move request of [category]?
 * [category] may be a granular catalogue group id or a legacy `move_*`
 * class — both resolve through [moveRequestGroups]; unknown values and
 * null partner classes fail closed.
 */
export function cargoPartnerServesMoveCategory(
  partnerClass: CargoPartnerClass | null,
  category: string,
): boolean {
  if (partnerClass == null) return false;
  const requestGroups = moveRequestGroups(category);
  if (requestGroups == null) return false;
  const allowed = PARTNER_ALLOWED_MOVE_GROUPS[partnerClass];
  return requestGroups.some((g) => (allowed as readonly string[]).includes(g));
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

  // Explicitly unverified capacity fails closed. The field is optional —
  // partners registered before verification existed carry declared
  // capacity only, which remains usable (their cargo application
  // approval is the verification of record today).
  if (d['capacityVerified'] === false) return null;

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
// Logistics partners — concurrent active-job cap + cumulative weight
// ---------------------------------------------------------------------------

/** Max simultaneously active bookings for ANY logistics partner class. */
export const PARTNER_MAX_ACTIVE_JOBS = 4;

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

/** Weight (kg) carried by one active ride doc — missing/invalid → 0. */
function activeRideWeightKg(data: FirebaseFirestore.DocumentData): number {
  const cargo = data?.['cargo'];
  if (cargo == null || typeof cargo !== 'object') return 0;
  const w = (cargo as Record<string, unknown>)['weightKg'];
  return typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 0;
}

/**
 * Atomic partner-capacity gate. MUST be called inside the assignment
 * transaction BEFORE any writes: reads the partner lock doc, counts
 * active assigned rides and sums their cargo weight; enforces BOTH the
 * per-partner active-job cap and the cumulative weight limit
 * (active weight + the incoming request's weight must stay ≤ the
 * partner's verified capacity). Returns true when the caller must write
 * the lock doc at the end of the transaction (the write is what
 * serializes concurrent acceptances).
 */
export async function assertPartnerCapacityInsideTx(
  db: Firestore,
  tx: Transaction,
  partnerUid: string,
  partnerClass: CargoPartnerClass | null,
  capacityKg: number | null,
  addedWeightKg: number | null | undefined,
): Promise<boolean> {
  if (partnerClass == null) return false;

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
  if (activeSnap.size >= PARTNER_MAX_ACTIVE_JOBS) {
    throw new RideDomainError(
      'JOB_LIMIT_REACHED',
      409,
      `Logistics partners can hold at most ${PARTNER_MAX_ACTIVE_JOBS} active jobs.`,
    );
  }
  const activeWeightKg = activeSnap.docs.reduce(
    (sum, doc) => sum + activeRideWeightKg(doc.data()),
    0,
  );
  const added =
    typeof addedWeightKg === 'number' && Number.isFinite(addedWeightKg)
      ? addedWeightKg
      : 0;
  if (capacityKg == null || activeWeightKg + added > capacityKg) {
    throw new RideDomainError(
      'CAPACITY_EXCEEDED',
      422,
      'You have exceeded maximum weight.',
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

/** Count of a partner's currently active (slot-occupying) jobs. */
export async function countPartnerActiveJobs(
  db: Firestore,
  partnerUid: string,
): Promise<number> {
  const snap = await db
    .collection('rides')
    .where('assignedDriverId', '==', partnerUid)
    .where('state', 'in', [...CAPACITY_ACTIVE_STATES])
    .get();
  return snap.size;
}

/** Total cargo weight (kg) across a partner's active jobs. */
export async function partnerActiveWeightKg(
  db: Firestore,
  partnerUid: string,
): Promise<number> {
  const snap = await db
    .collection('rides')
    .where('assignedDriverId', '==', partnerUid)
    .where('state', 'in', [...CAPACITY_ACTIVE_STATES])
    .get();
  return snap.docs.reduce((sum, doc) => sum + activeRideWeightKg(doc.data()), 0);
}
