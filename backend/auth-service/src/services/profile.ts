import type {
  OperatingRole,
  UserProfile,
  VendorStatus,
  VendorType,
} from '../types';
import { DisplayNameValidationError } from './display_name';

/**
 * Server-owned completeness rule for Phase 2A.
 *
 * Ride fields are not collected yet, so a passenger is "complete" only when
 * they have an active, non-banned account AND a non-empty displayName.
 * Until real onboarding lands, new users remain profileComplete=false.
 */
export function deriveProfileComplete(input: {
  role: string;
  isActive: boolean;
  banned: boolean;
  displayName: string | null;
}): boolean {
  if (!input.isActive || input.banned) {
    return false;
  }
  const name = input.displayName?.trim() ?? '';
  return name.length > 0;
}

export const AVATAR_DATA_MAX_LENGTH = 400_000;
const AVATAR_DATA_PREFIX = 'data:image/';

/**
 * Validates an avatar payload. Returns the canonical data URL, or null when
 * the caller asked to clear it. Throws on malformed/oversized input.
 */
export function normalizeAvatarData(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw !== 'string') {
    throw new DisplayNameValidationError('avatarData must be a string.');
  }
  const value = raw.trim();
  if (value === '') return null;
  if (
    !value.startsWith(AVATAR_DATA_PREFIX) ||
    value.length > AVATAR_DATA_MAX_LENGTH
  ) {
    throw new DisplayNameValidationError(
      'avatarData must be a data:image/* URL under 400KB.',
    );
  }
  return value;
}

export function toPublicProfile(doc: Record<string, unknown>, uid: string): UserProfile {
  const displayName =
    typeof doc.displayName === 'string' ? doc.displayName : null;
  const avatarData =
    typeof doc.avatarData === 'string' &&
    doc.avatarData.startsWith(AVATAR_DATA_PREFIX) &&
    doc.avatarData.length <= AVATAR_DATA_MAX_LENGTH
      ? doc.avatarData
      : null;
  const role = (doc.role as UserProfile['role']) ?? 'passenger';
  const driverStatus =
    (doc.driverStatus as UserProfile['driverStatus']) ?? 'none';
  const isActive = doc.isActive !== false;
  const banned = doc.banned === true;
  // Legacy docs predate activeMode — they behaved as passenger.
  const activeMode = doc.activeMode === 'driver' ? 'driver' : 'passenger';

  const vendorApplications = parseVendorApplications(doc.vendorApplications);

  // Operating role — explicit users/{uid}.operatingRole wins; otherwise
  // derived from which operating approval is held. Null when both driver
  // and cargo approvals coexist without an explicit choice.
  const explicitRole =
    doc.operatingRole === 'driver' || doc.operatingRole === 'logistics_partner'
      ? (doc.operatingRole as OperatingRole)
      : null;
  const driverApproved = role === 'driver' && driverStatus === 'approved';
  const cargoApproved = vendorApplications?.cargo?.status === 'approved';
  const operatingRole =
    explicitRole ??
    (driverApproved && !cargoApproved
      ? ('driver' as const)
      : cargoApproved && !driverApproved
        ? ('logistics_partner' as const)
        : null);

  return {
    uid,
    phoneNumber: typeof doc.phoneNumber === 'string' ? doc.phoneNumber : '',
    displayName,
    role,
    driverStatus,
    activeMode,
    operatingRole,
    isActive,
    banned,
    avatarData,
    profileComplete: deriveProfileComplete({
      role,
      isActive,
      banned,
      displayName,
    }),
    ...(vendorApplications ? { vendorApplications } : {}),
  };
}

const VENDOR_TYPES = new Set<VendorType>(['cargo', 'rental', 'service']);
const VENDOR_STATUSES = new Set<VendorStatus>([
  'pending',
  'approved',
  'rejected',
  'suspended',
]);

function parseVendorApplications(
  raw: unknown,
): UserProfile['vendorApplications'] {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const out: NonNullable<UserProfile['vendorApplications']> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!VENDOR_TYPES.has(key as VendorType)) continue;
    if (value == null || typeof value !== 'object') continue;
    const app = value as Record<string, unknown>;
    if (
      typeof app.status !== 'string' ||
      !VENDOR_STATUSES.has(app.status as VendorStatus)
    ) {
      continue;
    }
    const docKeys =
      app.documents != null &&
      typeof app.documents === 'object' &&
      !Array.isArray(app.documents)
        ? Object.keys(app.documents as Record<string, unknown>).filter(
            (k) =>
              typeof (app.documents as Record<string, unknown>)[k] ===
              'string',
          )
        : undefined;
    out[key as VendorType] = {
      status: app.status as VendorStatus,
      submittedAt: typeof app.submittedAt === 'string' ? app.submittedAt : '',
      ...(typeof app.reviewedAt === 'string'
        ? { reviewedAt: app.reviewedAt }
        : {}),
      ...(docKeys && docKeys.length > 0
        ? { documents: docKeys.sort() }
        : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
