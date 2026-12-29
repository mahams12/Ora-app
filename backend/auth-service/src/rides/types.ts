export const RIDE_STATES = [
  'SEARCHING',
  'OFFERS_AVAILABLE',
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'RIDE_COMPLETED',
  'DELIVERY_FAILED',
  'RETURNING',
  'RETURNED',
  'RIDE_CLOSED',
  'CANCELLED',
  'EXPIRED',
  'NO_SHOW',
] as const;

export type RideState = (typeof RIDE_STATES)[number];

export const OFFER_STATUSES = [
  'PENDING',
  'SELECTED',
  'SUPERSEDED',
  'WITHDRAWN',
  'EXPIRED',
] as const;

export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const OFFER_TYPES = [
  'PASSENGER_PRICE_ACCEPTED',
  'DRIVER_COUNTEROFFER',
] as const;

export type OfferType = (typeof OFFER_TYPES)[number];

export const PAYMENT_METHODS = ['CASH', 'WALLET', 'ONLINE_PAYMENT'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Ora Courier v2 — multi-stop, code-free delivery protocol.
 * Version 1 = OTP-era courier (parcelOtp present). Version 2 docs are
 * stamped at create; stops drive progression and evidence replaces codes.
 */
export const COURIER_PROTOCOL_OTP = 1;
export const COURIER_PROTOCOL_EVIDENCE = 2;

export const STOP_TYPES = ['PICKUP', 'SHOP', 'DROPOFF'] as const;
export type StopType = (typeof STOP_TYPES)[number];

export const STOP_STATUSES = [
  'PENDING',
  'ARRIVED',
  'WAITING_APPROVAL',
  'DONE',
  'FAILED',
  'SKIPPED',
] as const;
export type StopStatus = (typeof STOP_STATUSES)[number];

/** Ora Courier v2 — driver-reported per-stop failure reasons. */
export const STOP_FAILURE_REASONS = [
  'SENDER_UNAVAILABLE',
  'SHOP_CLOSED',
  'ITEM_UNAVAILABLE',
  'PRICE_REJECTED',
  'BUDGET_EXCEEDED',
  'RECEIVER_UNREACHABLE',
  'ADDRESS_INCORRECT',
  'RECEIVER_REJECTED',
  'PAYMENT_REFUSED',
  'PARCEL_DAMAGED',
  'OTHER',
] as const;
export type StopFailureReason = (typeof STOP_FAILURE_REASONS)[number];

/** Driver-reported cash settlement outcome (never platform-verified). */
export const SETTLEMENT_REPORTS = ['PAID', 'UNPAID', 'PARTIAL'] as const;
export type SettlementReport = (typeof SETTLEMENT_REPORTS)[number];

export const DISPUTE_STATUSES = ['OPEN', 'RESOLVED', 'DISMISSED'] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];

export const DISPUTE_CATEGORIES = [
  'NOT_DELIVERED',
  'PAYMENT_REFUSED',
  'ITEM_MISMATCH',
  'DAMAGED',
  'OVERCHARGE',
  'DRIVER_BEHAVIOR',
  'CUSTOMER_BEHAVIOR',
  'OTHER',
] as const;
export type DisputeCategory = (typeof DISPUTE_CATEGORIES)[number];

export interface StopItem {
  name: string;
  qty: number;
  note: string | null;
}

export interface StopQuoteItem extends StopItem {
  priceMinor: number;
}

export interface StopQuote {
  items: StopQuoteItem[];
  totalMinor: number;
  quotedAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
}

export interface StopPurchase {
  totalMinor: number;
  confirmedAt: string;
}

/** Ora Courier v2 — one ordered waypoint on a delivery itinerary. */
export interface RideStopDoc {
  seq: number;
  type: StopType;
  location: LatLng;
  label: string | null;
  instructions: string | null;
  /** buy_deliver — customer shopping list for SHOP stops. */
  items?: StopItem[];
  /** buy_deliver — per-shop spend cap (minor units). */
  shopBudgetMinor?: number | null;
  status: StopStatus;
  arrivedAt: string | null;
  doneAt: string | null;
  failedAt: string | null;
  failureReason: StopFailureReason | null;
  /** Server-measured driver-fix distance to stop at confirm time. */
  confirmedNearMeters: number | null;
  quote?: StopQuote | null;
  purchase?: StopPurchase | null;
}

/** buy_deliver — aggregate shopping bookkeeping (reimbursement, NOT fare). */
export interface ShoppingDoc {
  totalBudgetMinor: number;
  approvedTotalMinor: number;
  spentMinor: number;
  serviceFeeMinor: number;
  paymentArrangement: 'RIDER_CASH';
  attestationAcceptedAt: string | null;
}

/** Ora Courier v2 — server-computed cash breakdown; driver-reported status. */
export interface SettlementDoc {
  currency: string;
  deliveryFareMinor: number | null;
  shoppingTotalMinor: number;
  serviceFeeMinor: number;
  stopFeesMinor: number;
  totalDueMinor: number;
  driverReportedStatus: SettlementReport | null;
  driverReportedAt: string | null;
  customerAckAt: string | null;
  status: 'PENDING' | 'SETTLED' | 'DISPUTED';
}

/** Per-stop confirmation evidence recorded server-side (never blocks). */
export interface StopConfirmEvidence {
  seq: number;
  at: string;
  nearMeters: number | null;
  gpsFlag: boolean;
}

export interface DeliveryEvidence {
  confirms: StopConfirmEvidence[];
  customerAckAt: string | null;
}

export interface DisputeDoc {
  disputeId: string;
  rideId: string;
  reporterUid: string;
  reporterRole: 'passenger' | 'driver';
  category: DisputeCategory;
  message: string;
  status: DisputeStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolution: string | null;
}

export const DISPUTES_COLLECTION = 'disputes';
export const DELIVERY_CONFIG_COLLECTION = 'deliveryConfig';
export const DELIVERY_CONFIG_DOC_ID = 'global';

/** Phase 2N — server-derived rating directions (client cannot supply). */
export const RATING_TYPES = [
  'passenger_rates_driver',
  'driver_rates_passenger',
] as const;
export type RatingType = (typeof RATING_TYPES)[number];

export interface RatingDoc {
  rideId: string;
  raterId: string;
  ratedId: string;
  ratingType: RatingType;
  stars: number;
  createdAt: string;
}

/** MVP: max pending offers superseded inside the assignment transaction. */
export const MAX_OFFERS_SUPERSEDE_IN_TXN = 50;

export const RIDE_OFFER_TTL_MS = 3 * 60 * 1000;
export const RIDE_SEARCH_TTL_MS = 5 * 60 * 1000;

/**
 * Ora Move — cargo requests stay actionable far longer than passenger rides:
 * partners need time to see the manifest and respond. Request availability,
 * invite acceptance and pending offers all follow this window; cleanup and
 * expiry sweeps key off the ride `expiresAt` derived from it.
 */
export const MOVE_SEARCH_TTL_MS = 24 * 60 * 60 * 1000;
export const MOVE_OFFER_TTL_MS = 24 * 60 * 60 * 1000;

export function rideSearchTtlMs(serviceType: string): number {
  return serviceType === 'move' ? MOVE_SEARCH_TTL_MS : RIDE_SEARCH_TTL_MS;
}

export function rideOfferTtlMs(serviceType: string): number {
  return serviceType === 'move' ? MOVE_OFFER_TTL_MS : RIDE_OFFER_TTL_MS;
}
/** Phase 2M — passenger wait after DRIVER_ARRIVED before server NO_SHOW. */
export const RIDE_NO_SHOW_WAIT_MS = 5 * 60 * 1000;
export const IDEMPOTENCY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type LatLng = { lat: number; lng: number; address?: string };

/** Ora Courier — parcel size classes surfaced in the booking UI. */
export const PARCEL_SIZES = ['SMALL', 'MEDIUM', 'LARGE'] as const;
export type ParcelSize = (typeof PARCEL_SIZES)[number];

/**
 * Ora Courier — vehicle classes the sender may request (inDrive-style:
 * bike / car / rickshaw). Optional on the booking: when present, dispatch
 * waves only invite drivers whose vehicle maps to that class and any
 * direct offer from a mismatched driver is rejected.
 */
export const COURIER_VEHICLES = ['bike', 'car', 'rickshaw'] as const;
export type CourierVehicle = (typeof COURIER_VEHICLES)[number];

/**
 * Ride-category id → courier vehicle class. Driver onboarding stores a ride
 * category (`drivers/{uid}.vehicle.category`), not a physical type.
 */
const COURIER_VEHICLE_CATEGORIES: Record<CourierVehicle, readonly string[]> = {
  bike: ['zip'],
  car: [
    'easy',
    'breeze',
    'premium',
    'executive',
    'business',
    'six_seater',
    'seven_seater',
    'van',
    'bus',
  ],
  rickshaw: ['trio'],
};

/**
 * Physical vehicle class of a drivers/{uid} doc. Checks
 * `vehicle.category` (onboarding shape) then a literal `vehicle.type`
 * (seed/legacy shape). Returns null when the doc gives no usable class.
 */
export function driverCourierVehicle(
  driverDoc: Record<string, unknown> | null | undefined,
): CourierVehicle | null {
  const vehicle = driverDoc?.['vehicle'];
  if (vehicle == null || typeof vehicle !== 'object') return null;
  const v = vehicle as Record<string, unknown>;
  const category = v['category'];
  if (typeof category === 'string' && category.trim()) {
    for (const [cls, categories] of Object.entries(
      COURIER_VEHICLE_CATEGORIES,
    )) {
      if ((categories as readonly string[]).includes(category)) {
        return cls as CourierVehicle;
      }
    }
    return null;
  }
  const type = v['type'];
  return typeof type === 'string' &&
    (COURIER_VEHICLES as readonly string[]).includes(type)
    ? (type as CourierVehicle)
    : null;
}

/** Ora Courier — parcel content categories (drives limits/prohibited list). */
export const PARCEL_CATEGORIES = [
  'documents',
  'food',
  'fragile',
  'electronics',
  'clothing',
  'gifts',
  'other',
] as const;
export type ParcelCategory = (typeof PARCEL_CATEGORIES)[number];

/** Ora Courier — driver-reported delivery failure reasons. */
export const DELIVERY_FAILURE_REASONS = [
  'RECEIVER_UNREACHABLE',
  'ADDRESS_INCORRECT',
  'RECEIVER_REJECTED',
  'PARCEL_DAMAGED',
  'OTHER',
] as const;
export type DeliveryFailureReason = (typeof DELIVERY_FAILURE_REASONS)[number];

/**
 * Ora Courier — immutable parcel manifest captured at booking.
 * Contact fields are visible to the passenger and the assigned driver only
 * (publicRide viewer projection); never exposed through open discovery or
 * invite listings beyond the driver-visible summary.
 */
export interface ParcelDetails {
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  parcelCategory: ParcelCategory;
  size: ParcelSize;
  weightKg: number;
  quantity: number;
  description: string;
  handlingInstructions: string | null;
  /** Optional parcel photo — app-uploaded media URL (nullable, length-capped). */
  photoUrl: string | null;
}

/**
 * Ora Move — shipment scope for cargo bookings.
 * `intracity` runs inside one city (the ride `city`); `intercity` runs
 * between two cities and requires cargo.destinationCity (≠ ride city).
 */
export const CARGO_SHIPMENT_TYPES = ['intracity', 'intercity'] as const;
export type CargoShipmentType = (typeof CARGO_SHIPMENT_TYPES)[number];

/** Ora Move — cargo content classes surfaced in the booking UI. */
export const CARGO_TYPES = [
  'general',
  'furniture',
  'electronics',
  'appliances',
  'construction',
  'perishable',
  'documents',
  'other',
] as const;
export type CargoType = (typeof CARGO_TYPES)[number];

/** Ora Move — per-package dimensions in centimetres. */
export interface CargoDimensionsCm {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

/**
 * Ora Move — immutable cargo manifest captured at booking.
 * Same privacy class as the courier parcel manifest: contact fields are
 * visible to the passenger and the assigned driver only (publicRide viewer
 * projection); discovery/invite listings get a non-contact summary.
 */
export const CARGO_DELIVERY_TIME_PREFERENCES = [
  'asap',
  'within_6h',
  'within_12h',
  'within_24h',
  'custom',
] as const;
export type CargoDeliveryTimePreference =
  (typeof CARGO_DELIVERY_TIME_PREFERENCES)[number];

/**
 * Ora Move — sender's delivery-time preference. `customAt` is an ISO
 * timestamp required iff preference is `custom`; validated future-dated and
 * bounded at booking time. Null on the relative preferences.
 */
export interface CargoDeliveryTime {
  preference: CargoDeliveryTimePreference;
  customAt: string | null;
}

/**
 * Caps mirroring the marketplace photo rules (base64 JPEG data URLs). The
 * TOTAL across all photos is bounded so the manifest always fits inside the
 * Firestore 1MiB document limit alongside the rest of the ride.
 */
export const CARGO_PHOTO_MAX_COUNT = 4;
export const CARGO_PHOTOS_MAX_TOTAL_DATA_URL_LENGTH = 600_000; // ~450KB binary

export interface CargoDetails {
  shipmentType: CargoShipmentType;
  /** intercity only — destination city slug (normalized); null on intracity. */
  destinationCity: string | null;
  cargoType: CargoType;
  weightKg: number;
  packageCount: number;
  dimensionsCm: CargoDimensionsCm;
  description: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  pickupInstructions: string | null;
  deliveryInstructions: string | null;
  fragile: boolean;
  heavyCargo: boolean;
  handlingInstructions: string | null;
  /** Sender delivery-time preference — always present after introduction. */
  deliveryTime: CargoDeliveryTime;
  /** Base64 image data URLs of the cargo, shown to partners in the offer sheet. */
  photos: string[];
}

/**
 * Ora Move — cargo vehicle classes the sender may request. The selected
 * class is carried on `ride.category` (pricing key + driver matching),
 * mirroring how courier requests carry `courierVehicle`.
 */
export const MOVE_VEHICLES = [
  'move_loader',
  'move_pickup',
  'move_van',
  'move_truck',
] as const;
export type MoveVehicle = (typeof MOVE_VEHICLES)[number];

/**
 * Canonical granular move request categories — the catalogue logistics
 * vehicle-group ids (`catalogue_v1.json` `logistics` section). These are
 * the preferred `ride.category` values for new `serviceType === 'move'`
 * bookings: they let matching distinguish bikes vs three-wheelers,
 * vans vs trucks, and dedicated specialized/freight requests.
 *
 * `vans` is the catalogue "Vans & Mini Trucks" group — mini trucks are
 * not a separate request category because the catalogue does not split
 * them; both vehicle types share the `vans` request class.
 */
export const MOVE_REQUEST_GROUPS = [
  'bikes',
  'three_wheeler',
  'pickups',
  'vans',
  'trucks',
  'trailers',
  'specialized',
  'freight',
  'freight_air',
  'freight_rail',
  'freight_sea',
] as const;
export type MoveRequestGroup = (typeof MOVE_REQUEST_GROUPS)[number];

/**
 * Every category value accepted on a `serviceType === 'move'` booking:
 * the granular catalogue group ids plus the four legacy `move_*` classes
 * kept for backward compatibility with existing records and older
 * clients. Unknown values are rejected — never silently remapped.
 */
export const MOVE_REQUEST_CATEGORIES = [
  ...MOVE_REQUEST_GROUPS,
  ...MOVE_VEHICLES,
] as const;

export function isMoveRequestCategory(category: string): boolean {
  return (MOVE_REQUEST_CATEGORIES as readonly string[]).includes(category);
}

/**
 * Legacy `move_*` request class → the granular request groups it
 * historically covered. Used ONLY to match pre-existing records: a
 * legacy `move_truck` booking may have been a truck, trailer or
 * specialized load, so it resolves to the truck-level groups that old
 * clients could actually book. `freight` is excluded — freight requests
 * never collapsed onto road-vehicle classes in practice and freight
 * partners were never eligible for `move_*` requests.
 */
const LEGACY_MOVE_CATEGORY_GROUPS: Record<string, readonly MoveRequestGroup[]> = {
  move_loader: ['bikes', 'three_wheeler'],
  move_pickup: ['pickups'],
  move_van: ['vans'],
  move_truck: ['trucks', 'trailers', 'specialized'],
};

/**
 * Resolve any accepted move request category to the set of granular
 * request groups it represents. Granular group ids resolve to
 * themselves; legacy `move_*` ids resolve to their implied group set;
 * anything else → null (fail closed).
 */
export function moveRequestGroups(
  category: string,
): readonly MoveRequestGroup[] | null {
  if ((MOVE_REQUEST_GROUPS as readonly string[]).includes(category)) {
    return [category as MoveRequestGroup];
  }
  return LEGACY_MOVE_CATEGORY_GROUPS[category] ?? null;
}

/**
 * Marketplace logistics tiles → the cargo vehicle class they dispatch to.
 * Customers pick a tile (e.g. "Pickups & Light Commercial"); the tile id is
 * carried on `ride.category` as the pricing key, while partner matching
 * still resolves through the coarser vehicle class.
 */
export const MOVE_VEHICLE_GROUPS: Readonly<Record<string, MoveVehicle>> = {
  bikes: 'move_loader',
  three_wheeler: 'move_loader',
  pickups: 'move_pickup',
  vans: 'move_van',
  trucks: 'move_truck',
  trailers: 'move_truck',
  specialized: 'move_truck',
  freight: 'move_truck',
};

/** Any value that may legitimately appear on a move ride's `category`. */
export const MOVE_CATEGORIES = [
  ...MOVE_VEHICLES,
  ...Object.keys(MOVE_VEHICLE_GROUPS),
] as const;

/** Resolve a move `category` (tile id or legacy class) to its vehicle class. */
export function moveVehicleClass(category: unknown): MoveVehicle | null {
  const value = typeof category === 'string' ? category.trim() : '';
  if ((MOVE_VEHICLES as readonly string[]).includes(value)) {
    return value as MoveVehicle;
  }
  return MOVE_VEHICLE_GROUPS[value] ?? null;
}

/**
 * Move vehicle class → cargo-partner `details.vehicleType` values that
 * qualify. Cargo partners register their vehicle on the logistics
 * application (`users/{uid}.vendorApplications.cargo.details.vehicleType`)
 * with display labels like "Loader Rickshaw" — never on the driver
 * onboarding profile. Canonical `move_*` ids and common fleet aliases are
 * accepted for seeded/imported applications.
 */
const CARGO_PARTNER_VEHICLE_TYPES: Record<MoveVehicle, readonly string[]> = {
  move_loader: ['loader rickshaw', 'loader', 'move_loader'],
  move_pickup: ['pickup', 'shehzore', 'move_pickup'],
  move_van: ['cargo van', 'van', 'move_van'],
  move_truck: [
    'truck / lorry',
    'trailer',
    'container truck',
    'truck',
    'move_truck',
  ],
};

/**
 * Map a cargo-partner `details.vehicleType` value to its move vehicle
 * class — case-insensitive; null/unknown values yield null.
 */
export function moveVehicleFromCargoType(
  vehicleType: string | null | undefined,
): MoveVehicle | null {
  if (vehicleType == null) return null;
  const normalized = vehicleType.trim().toLowerCase();
  if (!normalized) return null;
  for (const [cls, types] of Object.entries(CARGO_PARTNER_VEHICLE_TYPES)) {
    if (types.includes(normalized)) return cls as MoveVehicle;
  }
  return null;
}

/**
 * Cargo vehicle class of a users/{uid} doc — the logistics partner's
 * registered vehicle from `vendorApplications.cargo.details.vehicleType`.
 */
export function cargoPartnerMoveVehicle(
  userDoc: Record<string, unknown> | null | undefined,
): MoveVehicle | null {
  const apps = userDoc?.['vendorApplications'];
  if (apps == null || typeof apps !== 'object') return null;
  const cargo = (apps as Record<string, unknown>)['cargo'];
  if (cargo == null || typeof cargo !== 'object') return null;
  const details = (cargo as Record<string, unknown>)['details'];
  if (details == null || typeof details !== 'object') return null;
  const vehicleType = (details as Record<string, unknown>)['vehicleType'];
  return moveVehicleFromCargoType(
    typeof vehicleType === 'string' ? vehicleType : null,
  );
}

/**
 * Ora Courier — server-issued single-use confirmation codes.
 * Generated inside the offer-select transaction; each code is consumed by its
 * transition (pickup→RIDE_STARTED, delivery→RIDE_COMPLETED, return→RETURNED).
 * Stored server-side only; exposed to the passenger via publicRide, never to
 * any driver or third party. `attempts` caps brute-force tries across codes.
 */
export interface ParcelOtp {
  pickupCode: string;
  deliveryCode: string;
  returnCode: string;
  expiresAt: string;
  attempts: number;
  pickupUsedAt: string | null;
  deliveryUsedAt: string | null;
  returnUsedAt: string | null;
}

export interface PricingSnapshotDoc {
  snapshotId: string;
  recommendedFareMinor: number;
  offerBoundMinMinor: number;
  offerBoundMaxMinor: number;
  currency: string;
  pricingRulesVersion: string;
  computedAt: string;
  expiresAt: string;
  inputs?: Record<string, unknown>;
}

export interface RideDoc {
  rideId: string;
  passengerId: string;
  assignedDriverId: string | null;
  /**
   * Denormalized identity of the assigned driver copied from the selected
   * offer at assignment time. The passenger already sees this exact snapshot
   * in the offers inbox before selecting — zero new privacy exposure. Null
   * until assignment.
   */
  assignedDriverSnapshot?: Record<string, unknown> | null;
  state: RideState;
  version: number;
  requestVersion: number;
  category: string;
  serviceType: string;
  /**
   * Optional city metadata (UX/ops). NOT a spatial matching gate for N3/N4.
   * May be absent on historical rides (no backfill).
   */
  city?: string;
  /**
   * N4 — last completed dispatch wave (0 = none). Optional until first wave.
   */
  dispatchWave?: number;
  /**
   * N4 — ISO timestamp when the next wave is eligible; null when none / exhausted / stopped.
   */
  dispatchNextAt?: string | null;
  /**
   * N4 — dispatch cursor status.
   */
  dispatchStatus?: 'none' | 'active' | 'exhausted' | 'stopped';
  pickup: LatLng;
  destination: LatLng;
  routePolyline: string | null;
  distanceKm: number | null;
  estimatedDurationMin: number | null;
  pricingSnapshotId: string;
  recommendedFareMinor: number;
  passengerOfferMinor: number;
  agreedFareMinor: number | null;
  agreedOfferId: string | null;
  agreedFareCurrency: string | null;
  feePolicySnapshot: Record<string, unknown> | null;
  /**
   * Payout snapshot — derived once inside the offer-select transaction;
   * immutable thereafter (same immutability class as the assignment snapshot).
   * Null on rides selected before the payout model (no backfill) and whenever
   * the policy resolution was UNAVAILABLE.
   */
  driverPayoutMinor: number | null;
  platformFeeMinor: number | null;
  payoutCurrency: string | null;
  paymentMethod: PaymentMethod;
  paymentIntentId: string | null;
  passengerCount: number;
  /**
   * Ora Courier — present only when serviceType === 'courier'.
   * Validated at create; immutable thereafter (parcel contents can't change
   * once drivers have quoted on it).
   */
  parcel?: ParcelDetails;
  /**
   * Ora Courier — sender-requested vehicle class (bike/car/rickshaw).
   * Optional; when set, dispatch only invites matching-vehicle drivers and
   * mismatched drivers cannot offer. Immutable after create.
   */
  courierVehicle?: CourierVehicle;
  /**
   * Women-Only rides — present only when serviceType === 'ride'.
   * Set at create; immutable thereafter. Only drivers flagged
   * `drivers/{uid}.womenOnly === true` (admin-verified) may see, be
   * invited to, offer on, or be assigned this request. Women drivers
   * still see and serve every regular request.
   */
  womenOnly?: boolean;
  /**
   * Ora Move — present only when serviceType === 'move'.
   * Validated at create; immutable thereafter (cargo contents can't change
   * once partners have quoted on it).
   */
  cargo?: CargoDetails;
  /**
   * Ora Courier — server-issued confirmation codes (pickup/delivery/return).
   * Present only on assigned courier rides; NEVER serialized to drivers.
   */
  parcelOtp?: ParcelOtp;
  /** Ora Courier — optional parcel-condition photo taken at pickup. */
  pickupPhotoUrl?: string | null;
  /** Ora Courier — delivery failure bookkeeping. */
  deliveryFailedAt?: string | null;
  deliveryFailedReason?: DeliveryFailureReason | null;
  /** Ora Courier — return-to-sender bookkeeping. */
  returnStartedAt?: string | null;
  returnedAt?: string | null;
  /**
   * Ora Courier v2 — delivery protocol stamp written at create.
   * Absent/1 = OTP-era (parcelOtp issued at select). 2 = code-free,
   * stops-driven. Never mutated after create.
   */
  courierProtocolVersion?: 1 | 2;
  /** Ora Courier v2 — ordered itinerary (2–maxStops). pickup=first, destination=last. */
  stops?: RideStopDoc[];
  /** Ora Courier v2 — index of the next actionable stop. */
  currentStopIndex?: number;
  /** buy_deliver — shopping budget/spend bookkeeping (reimbursement, not fare). */
  shopping?: ShoppingDoc;
  /** Ora Courier v2 — cash breakdown + driver-reported settlement status. */
  settlement?: SettlementDoc;
  /** Ora Courier v2 — per-stop confirmation evidence. */
  evidence?: DeliveryEvidence;
  /** Ora Courier v2 — at least one stop FAILED/SKIPPED before completion. */
  partialFulfillment?: boolean;
  /** Ora Courier v2 — dispute pointer (disputes collection holds the doc). */
  disputeStatus?: 'none' | 'OPEN' | 'RESOLVED' | 'DISMISSED';
  disputeId?: string | null;
  expiresAt: string;
  assignedAt: string | null;
  /** Phase 2L — wait-clock start; set once on DRIVER_ARRIVED; immutable thereafter. */
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  closedAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  cancellationFeeMinor: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface RideOfferDoc {
  offerId: string;
  rideId: string;
  driverId: string;
  amountMinor: number;
  currency: string;
  type: OfferType;
  status: OfferStatus;
  requestVersion: number;
  expiresAt: string;
  driverSnapshot: Record<string, unknown> | null;
  createdAt: string;
  selectedAt: string | null;
  withdrawnAt: string | null;
}

export interface IdempotencyRecordDoc {
  idempotencyKey: string;
  requestHash: string;
  actorId: string;
  operation: string;
  resourceId: string | null;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  responseSnapshot: {
    httpStatus: number;
    body: unknown;
  } | null;
  createdAt: string;
  expiresAt: string;
}

export type OutboxPublishState =
  | 'PENDING'
  | 'CLAIMED'
  | 'DELIVERED'
  | 'DEAD_LETTER';

export interface OutboxEventDoc {
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  schemaVersion: number;
  occurredAt: string;
  correlationId: string;
  causationId: string | null;
  payload: Record<string, unknown>;
  /** Writers create PENDING; D1 projector may advance CLAIMED/DELIVERED/DEAD_LETTER. */
  publishState: OutboxPublishState;
  attemptCount: number;
  nextAttemptAt: string;
  leaseOwner?: string | null;
  leaseExpiresAt?: string | null;
  updatedAt?: string;
}

export class RideDomainError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'RideDomainError';
  }
}

export class IdempotencyReplay {
  constructor(
    readonly httpStatus: number,
    readonly body: unknown,
  ) {}
}
