import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { grantWelcomeBonusInsideTx } from '../wallet/wallet';
import { toPublicProfile, normalizeAvatarData } from './profile';
import { normalizeDisplayName } from './display_name';
import { N3_BUSY_RIDE_STATES } from '../drivers/nearby_service';
import {
  vendorDocId,
  VENDOR_RESUBMIT_REVIEW_FIELDS,
} from '../vendors/vendor_lifecycle';
import type {
  ActiveMode,
  AuthenticatedCaller,
  OperatingRole,
  UserProfile,
  VendorRoleSummary,
  VendorType,
} from '../types';

const USERS = 'users';
const RIDES = 'rides';

export const VENDOR_TYPES: readonly VendorType[] = [
  'cargo',
  'rental',
  'service',
];

export const ACTIVE_MODES: readonly ActiveMode[] = ['passenger', 'driver'];

/**
 * Passenger-side states that block switching to driver mode: the user has a
 * live booking they must finish or cancel first. Terminal states and the
 * closeable end states (RIDE_COMPLETED, RETURNED) do not block.
 */
export const PASSENGER_BLOCK_STATES = [
  'SEARCHING',
  'OFFERS_AVAILABLE',
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'DELIVERY_FAILED',
  'RETURNING',
] as const;

export class UserNotFoundError extends Error {
  constructor() {
    super('USER_NOT_FOUND');
    this.name = 'UserNotFoundError';
  }
}

/**
 * Idempotent first-sign-in bootstrap.
 *
 * Identity ALWAYS comes from the verified Firebase token — never from the
 * request body. Concurrent calls for the same uid create at most one document.
 */
export async function registerUser(
  db: Firestore,
  caller: AuthenticatedCaller,
  now: Date,
): Promise<UserProfile> {
  const ref = db.collection(USERS).doc(caller.uid);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      return;
    }

    // Welcome bonus — reads config/ledger/account first (Firestore requires
    // all reads before writes), then posts the credit inside this tx.
    const bonusPoints = await grantWelcomeBonusInsideTx(
      db,
      tx,
      caller.uid,
      now,
    );

    tx.set(ref, {
      uid: caller.uid,
      phoneNumber: caller.phoneNumber ?? '',
      displayName: null,
      role: 'passenger',
      driverStatus: 'none',
      activeMode: 'passenger',
      isActive: true,
      banned: false,
      ...(bonusPoints > 0
        ? {
            rewards: {
              welcomeBonus: {
                points: bonusPoints,
                grantedAt: now.toISOString(),
              },
            },
          }
        : {}),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  });

  const after = await ref.get();
  if (!after.exists) {
    throw new Error('REGISTER_PERSIST_FAILED');
  }
  return toPublicProfile(after.data() ?? {}, caller.uid);
}

export async function getMe(
  db: Firestore,
  caller: AuthenticatedCaller,
): Promise<UserProfile | null> {
  const snap = await db.collection(USERS).doc(caller.uid).get();
  if (!snap.exists) {
    return null;
  }
  const profile = toPublicProfile(snap.data() ?? {}, caller.uid);
  // D-02: marketplace vendor roles are additive — read from vendors/{uid}_{kind},
  // never from users.role.
  const vendorsSnap = await db
    .collection('vendors')
    .where('ownerUid', '==', caller.uid)
    .get();
  profile.vendorRoles = vendorsSnap.docs.map((d) => {
    const data = d.data();
    return {
      vendorId: d.id,
      kind: (data.kind ?? 'rental') as VendorRoleSummary['kind'],
      status: typeof data.status === 'string' ? data.status : 'pending',
    };
  });
  return profile;
}

/**
 * Thrown when a mode switch is refused because the account has a live job in
 * the current mode (active ride, courier delivery, or return leg).
 */
export class ModeSwitchBlockedError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
    readonly activeRideId: string | null = null,
  ) {
    super(message);
    this.name = 'ModeSwitchBlockedError';
  }
}

/**
 * Server-authoritative Passenger ⇄ Driver mode switch.
 *
 * - mode='driver' requires driverStatus='approved' (pending/suspended/never-
 *   onboarded get distinct refusal codes for the UI). A live passenger-side
 *   booking blocks the switch — finish or cancel it first.
 * - mode='passenger' blocks while the caller is the assigned driver on an
 *   in-flight job (N3 busy states incl. courier custody). Availability is
 *   flipped offline by the route handler via DriverAvailabilityService so the
 *   account can never be a "ghost driver" from passenger mode.
 * - `role` is never downgraded; an approved driver switching to driver mode
 *   with a legacy role='passenger' doc is repaired to role='driver'.
 *
 * The eligibility check + write happen inside one transaction, so concurrent
 * switches from multiple devices converge safely (last write wins; the guard
 * is re-evaluated inside the tx).
 */
export async function switchMode(
  db: Firestore,
  caller: AuthenticatedCaller,
  modeRaw: unknown,
  now: Date,
): Promise<UserProfile> {
  if (
    typeof modeRaw !== 'string' ||
    !(ACTIVE_MODES as readonly string[]).includes(modeRaw)
  ) {
    throw new ModeSwitchBlockedError(
      'VALIDATION_ERROR',
      400,
      "mode must be 'passenger' or 'driver'.",
    );
  }
  const mode = modeRaw as ActiveMode;
  const ref = db.collection(USERS).doc(caller.uid);
  const nowIso = now.toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new UserNotFoundError();
    }
    const data = snap.data() ?? {};
    if (data.isActive === false || data.banned === true) {
      throw new ModeSwitchBlockedError(
        'ACCOUNT_DISABLED',
        403,
        'This account is disabled.',
      );
    }
    const driverStatus =
      typeof data.driverStatus === 'string' ? data.driverStatus : 'none';
    const isApprovedDriver = driverStatus === 'approved';
    const cargoApp = ((data.vendorApplications ?? {}) as Record<
      string,
      unknown
    >)['cargo'] as Record<string, unknown> | undefined;
    const isDeliveryOperator =
      isApprovedDriver || cargoApp?.['status'] === 'approved';

    if (mode === 'driver') {
      if (driverStatus === 'pending') {
        throw new ModeSwitchBlockedError(
          'DRIVER_APPROVAL_PENDING',
          409,
          'Driver application is still under review.',
        );
      }
      if (driverStatus === 'suspended') {
        throw new ModeSwitchBlockedError(
          'DRIVER_SUSPENDED',
          403,
          'Driver access is suspended.',
        );
      }
      if (!isApprovedDriver) {
        throw new ModeSwitchBlockedError(
          'DRIVER_ONBOARDING_REQUIRED',
          409,
          'Complete driver onboarding before switching to driver mode.',
        );
      }
      const activeAsPassenger = await tx.get(
        db
          .collection(RIDES)
          .where('passengerId', '==', caller.uid)
          .where('state', 'in', [...PASSENGER_BLOCK_STATES])
          .limit(1),
      );
      if (!activeAsPassenger.empty) {
        const rideId = String(activeAsPassenger.docs[0]?.data()?.rideId ?? '');
        throw new ModeSwitchBlockedError(
          'ACTIVE_JOB',
          409,
          'Finish or cancel your active booking before switching modes.',
          rideId || null,
        );
      }
      const patch: Record<string, unknown> = {
        activeMode: 'driver',
        updatedAt: nowIso,
      };
      if (data.role !== 'driver') {
        // Legacy approved-driver doc missing role='driver' — repair, never merge.
        patch.role = 'driver';
      }
      tx.update(ref, patch);
      return;
    }

    // mode === 'passenger': block while assigned on an in-flight job
    // (approved driver or logistics partner).
    if (isDeliveryOperator) {
      const activeAsDriver = await tx.get(
        db
          .collection(RIDES)
          .where('assignedDriverId', '==', caller.uid)
          .where('state', 'in', [...N3_BUSY_RIDE_STATES])
          .limit(1),
      );
      if (!activeAsDriver.empty) {
        const rideId = String(activeAsDriver.docs[0]?.data()?.rideId ?? '');
        throw new ModeSwitchBlockedError(
          'ACTIVE_JOB',
          409,
          'You have an active trip or delivery. Finish it or return the parcel before switching to passenger mode.',
          rideId || null,
        );
      }
    }
    tx.update(ref, { activeMode: 'passenger', updatedAt: nowIso });
  });

  const profile = await getMe(db, caller);
  if (!profile) {
    throw new UserNotFoundError();
  }
  return profile;
}

export const OPERATING_ROLES: readonly OperatingRole[] = [
  'driver',
  'logistics_partner',
];

export class OperatingRoleError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'OperatingRoleError';
  }
}

/**
 * Records the account's single operating role (Driver XOR Logistics
 * Partner). Called explicitly only for legacy dual-approved accounts that
 * hold both approvals without an `operatingRole` field — single-role
 * accounts resolve implicitly and never need this. Once set the role is
 * locked; switching professions requires admin action on the approvals.
 */
export async function setOperatingRole(
  db: Firestore,
  caller: AuthenticatedCaller,
  roleRaw: unknown,
  now: Date,
): Promise<UserProfile> {
  if (
    typeof roleRaw !== 'string' ||
    !(OPERATING_ROLES as readonly string[]).includes(roleRaw)
  ) {
    throw new OperatingRoleError(
      'VALIDATION_ERROR',
      400,
      "role must be 'driver' or 'logistics_partner'.",
    );
  }
  const role = roleRaw as OperatingRole;
  const ref = db.collection(USERS).doc(caller.uid);
  const nowIso = now.toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new UserNotFoundError();
    }
    const data = snap.data() ?? {};
    if (data.isActive === false || data.banned === true) {
      throw new OperatingRoleError(
        'ACCOUNT_DISABLED',
        403,
        'This account is disabled.',
      );
    }
    const driverApproved =
      data.role === 'driver' && data.driverStatus === 'approved';
    const apps = (data.vendorApplications ?? {}) as Record<
      string,
      Record<string, unknown>
    >;
    const cargoApproved = apps['cargo']?.['status'] === 'approved';
    const held = role === 'driver' ? driverApproved : cargoApproved;
    if (!held) {
      throw new OperatingRoleError(
        'OPERATING_ROLE_NOT_HELD',
        403,
        role === 'driver'
          ? 'This account does not hold an approved driver application.'
          : 'This account does not hold an approved cargo partner application.',
      );
    }
    const existing = data.operatingRole;
    if (existing != null && existing !== role) {
      throw new OperatingRoleError(
        'OPERATING_ROLE_LOCKED',
        409,
        'Operating role is already set and cannot be changed here.',
      );
    }
    if (existing !== role) {
      tx.update(ref, { operatingRole: role, updatedAt: nowIso });
    }
  });

  const profile = await getMe(db, caller);
  if (!profile) {
    throw new UserNotFoundError();
  }
  return profile;
}

export class VendorApplicationError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'VendorApplicationError';
  }
}

const VENDOR_DETAILS_MAX_KEYS = 20;
const VENDOR_DETAILS_MAX_VALUE_LEN = 500;
const VENDOR_DETAILS_MAX_BYTES = 4_000;

/**
 * Keeps only shallow scalar fields from a vendor application payload —
 * enough for admin review, too small to abuse as free-form storage.
 */
function normalizeVendorDetails(
  raw: unknown,
): Record<string, string | number | boolean> | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new VendorApplicationError(
      'VALIDATION_ERROR',
      400,
      'details must be a JSON object.',
    );
  }
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(out).length >= VENDOR_DETAILS_MAX_KEYS) break;
    if (typeof key !== 'string' || key.length === 0 || key.length > 60) {
      continue;
    }
    if (
      typeof value === 'string' &&
      value.trim().length > 0 &&
      value.length <= VENDOR_DETAILS_MAX_VALUE_LEN
    ) {
      out[key] = value.trim();
    } else if (
      (typeof value === 'number' && Number.isFinite(value)) ||
      typeof value === 'boolean'
    ) {
      out[key] = value;
    }
  }
  if (JSON.stringify(out).length > VENDOR_DETAILS_MAX_BYTES) {
    throw new VendorApplicationError(
      'VALIDATION_ERROR',
      400,
      'details payload too large.',
    );
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Server-authoritative partner application. Mirrors the driver onboarding
 * gate: apply once → pending until an admin flips vendorApplications.{type}
 * to approved/rejected/suspended (seed script or console).
 *
 * [autoApprove] is a DEV-ONLY bypass (VENDOR_AUTO_APPROVE env, emulator
 * scripts): the application lands as 'approved' with an `autoApproved`
 * marker instead of 'pending'. Production never enables it.
 *
 * Idempotent: re-submitting while pending or approved is a no-op that
 * returns the current profile. Rejected applicants may re-apply; suspended
 * is hard-blocked like DRIVER_SUSPENDED.
 */
export async function applyVendorApplication(
  db: Firestore,
  caller: AuthenticatedCaller,
  typeRaw: unknown,
  detailsRaw: unknown,
  now: Date,
  autoApprove = false,
  vehiclePhotoDataRaw?: unknown,
  documentsRaw?: unknown,
): Promise<UserProfile> {
  if (
    typeof typeRaw !== 'string' ||
    !(VENDOR_TYPES as readonly string[]).includes(typeRaw)
  ) {
    throw new VendorApplicationError(
      'VALIDATION_ERROR',
      400,
      "type must be 'cargo', 'rental', or 'service'.",
    );
  }
  const type = typeRaw as VendorType;
  const details = normalizeVendorDetails(detailsRaw);
  // Cargo partner vehicle year — same bounds as driver onboarding
  // (integer 1980..next year, accepted as string or number). Details are
  // otherwise free-form scalars, so this is validated explicitly rather
  // than inside normalizeVendorDetails.
  if (type === 'cargo' && details?.['vehicleYear'] !== undefined) {
    const rawYear = details['vehicleYear'];
    const year =
      typeof rawYear === 'number'
        ? rawYear
        : typeof rawYear === 'string' && /^\d{4}$/.test(rawYear.trim())
          ? Number.parseInt(rawYear.trim(), 10)
          : null;
    const maxVehicleYear = now.getUTCFullYear() + 1;
    if (
      year == null ||
      !Number.isInteger(year) ||
      year < 1980 ||
      year > maxVehicleYear
    ) {
      throw new VendorApplicationError(
        'VALIDATION_ERROR',
        400,
        `details.vehicleYear must be a 4-digit year from 1980 to ${maxVehicleYear}.`,
      );
    }
    details['vehicleYear'] = year;
  }
  // Vehicle photo — data:image/* base64, same shape/cap as profile avatars.
  // Stored on the application object (not inside details, whose values are
  // capped at 500 chars for abuse resistance).
  let vehiclePhotoData: string | undefined;
  if (vehiclePhotoDataRaw !== undefined && vehiclePhotoDataRaw !== null) {
    if (
      typeof vehiclePhotoDataRaw !== 'string' ||
      !vehiclePhotoDataRaw.startsWith('data:image/') ||
      vehiclePhotoDataRaw.length > 400_000
    ) {
      throw new VendorApplicationError(
        'VALIDATION_ERROR',
        400,
        'vehiclePhotoData must be a data:image/* URL under 400KB.',
      );
    }
    vehiclePhotoData = vehiclePhotoDataRaw;
  }
  // Verification documents (RC / CNIC / business docs) — same data:image/*
  // shape and per-file cap as vehiclePhotoData, restricted to a fixed key
  // set so clients cannot stuff arbitrary entries into the user doc. The
  // aggregate cap mirrors the mobile codec budget (3 docs × ~90KB max
  // each) and keeps the whole request inside the 512KB body parser.
  let documents: Record<string, string> | undefined;
  if (documentsRaw !== undefined && documentsRaw !== null) {
    const allowed = new Set([
      'registrationCertificate',
      'cnicPhoto',
      'businessDocument',
    ]);
    if (typeof documentsRaw !== 'object' || Array.isArray(documentsRaw)) {
      throw new VendorApplicationError(
        'VALIDATION_ERROR',
        400,
        'documents must be an object of data:image/* URLs.',
      );
    }
    const entries = Object.entries(documentsRaw as Record<string, unknown>);
    let total = 0;
    const out: Record<string, string> = {};
    for (const [key, value] of entries) {
      if (!allowed.has(key)) {
        throw new VendorApplicationError(
          'VALIDATION_ERROR',
          400,
          `documents.${key} is not a supported document slot.`,
        );
      }
      if (
        typeof value !== 'string' ||
        !value.startsWith('data:image/') ||
        value.length > 400_000
      ) {
        throw new VendorApplicationError(
          'VALIDATION_ERROR',
          400,
          `documents.${key} must be a data:image/* URL under 400KB.`,
        );
      }
      total += value.length;
      if (total > 400_000) {
        throw new VendorApplicationError(
          'VALIDATION_ERROR',
          400,
          'documents must fit under 400KB in total.',
        );
      }
      out[key] = value;
    }
    if (entries.length > 0) {
      documents = out;
    }
  }
  const ref = db.collection(USERS).doc(caller.uid);
  const nowIso = now.toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new UserNotFoundError();
    }
    const data = snap.data() ?? {};
    if (data.isActive === false || data.banned === true) {
      throw new VendorApplicationError(
        'ACCOUNT_DISABLED',
        403,
        'This account is disabled.',
      );
    }
    const apps = (data.vendorApplications ?? {}) as Record<
      string,
      { status?: unknown }
    >;
    const existing = apps[type];
    if (
      existing &&
      (existing.status === 'pending' || existing.status === 'approved')
    ) {
      // Idempotent no-op — profile is re-read below.
      return;
    }
    if (existing && existing.status === 'suspended') {
      throw new VendorApplicationError(
        'VENDOR_SUSPENDED',
        403,
        'This partner access is suspended — contact support.',
      );
    }
    // Operating roles are mutually exclusive: an approved driver cannot
    // hold cargo partner access (and vice versa — the driver onboarding
    // and approval paths apply the mirror-image guard).
    if (type === 'cargo') {
      const driverApproved =
        data.role === 'driver' && data.driverStatus === 'approved';
      if (driverApproved || data.operatingRole === 'driver') {
        throw new VendorApplicationError(
          'ROLE_CONFLICT',
          409,
          'Driver and logistics partner roles are mutually exclusive. ' +
            'This account already operates as a driver.',
        );
      }
    }
    tx.update(ref, {
      [`vendorApplications.${type}`]: {
        status: autoApprove ? 'approved' : 'pending',
        submittedAt: nowIso,
        ...(autoApprove ? { autoApproved: true } : {}),
        ...(details ? { details } : {}),
        ...(vehiclePhotoData ? { vehiclePhotoData } : {}),
        ...(documents ? { documents } : {}),
      },
      // DEV auto-approve lands the cargo approval AND its operating role
      // in one write; production approvals resolve the role implicitly
      // (single approval) or via POST /v1/auth/operating-role (legacy
      // dual-approved accounts).
      ...(autoApprove && type === 'cargo'
        ? { operatingRole: 'logistics_partner' as const }
        : {}),
      updatedAt: nowIso,
    });
    if (type === 'cargo') {
      // Dual-write into the vendors review pipeline: cargo applications
      // historically lived only on users.vendorApplications.cargo, which no
      // admin surface reads — so applicants could never be approved. The
      // vendors/{uid}_logistics doc makes them reviewable through the normal
      // vendors queue; applyVendorReviewTransition syncs the status back to
      // the user doc (which dispatch/eligibility reads).
      const cargoStatus = autoApprove ? 'approved' : 'pending';
      const resubmitClears = Object.fromEntries(
        VENDOR_RESUBMIT_REVIEW_FIELDS.map((f) => [f, FieldValue.delete()]),
      );
      const vendorId = vendorDocId(caller.uid, 'logistics');
      const detailStr = (k: string) =>
        typeof details?.[k] === 'string' && details[k]
          ? (details[k] as string)
          : null;
      tx.set(
        db.collection('vendors').doc(vendorId),
        {
          ownerUid: caller.uid,
          kind: 'logistics',
          status: cargoStatus,
          displayName:
            typeof data.displayName === 'string' && data.displayName
              ? data.displayName
              : '—',
          businessName: detailStr('businessName'),
          businessType: detailStr('businessType'),
          businessAddress: detailStr('businessAddress'),
          city: '—',
          onboardingSubmittedAt: nowIso,
          applicationVersion: FieldValue.increment(1),
          updatedAt: nowIso,
          ...(cargoStatus === 'pending' ? resubmitClears : {}),
        },
        { merge: true },
      );
      // KYC contact + documents — cargo applications collect these in
      // details/documents on the user doc; mirror them so the admin
      // vendor-review Private/KYC section renders real data.
      tx.set(
        db.collection('vendorPrivate').doc(vendorId),
        {
          vendorId,
          ownerUid: caller.uid,
          phone: detailStr('contactNumber'),
          ...(documents ? { documents } : {}),
          updatedAt: nowIso,
        },
        { merge: true },
      );
    }
  });

  const profile = await getMe(db, caller);
  if (!profile) {
    throw new UserNotFoundError();
  }
  return profile;
}

/**
 * Updates only displayName + updatedAt for the authenticated caller.
 * Security fields are never written from this path.
 */
export async function updateProfile(
  db: Firestore,
  caller: AuthenticatedCaller,
  displayNameRaw: unknown,
  now: Date,
  avatarDataRaw?: unknown,
): Promise<UserProfile> {
  const displayName = normalizeDisplayName(displayNameRaw);
  // undefined → leave untouched; null/'' → clear; string → validate+set.
  const avatarData =
    avatarDataRaw === undefined ? undefined : normalizeAvatarData(avatarDataRaw);
  const ref = db.collection(USERS).doc(caller.uid);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new UserNotFoundError();
    }
    const patch: Record<string, unknown> = {
      displayName,
      updatedAt: now.toISOString(),
    };
    if (avatarData === null) {
      patch.avatarData = null;
    } else if (avatarData !== undefined) {
      patch.avatarData = avatarData;
    }
    tx.update(ref, patch);
  });

  const after = await ref.get();
  if (!after.exists) {
    throw new UserNotFoundError();
  }
  return toPublicProfile(after.data() ?? {}, caller.uid);
}
