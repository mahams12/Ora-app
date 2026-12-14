export type DriverStatus = 'none' | 'pending' | 'approved' | 'suspended';
export type UserRole = 'passenger' | 'driver' | 'admin';

/** Partner/vendor roles that post listings. Each is applied + approved independently. */
export type VendorType = 'cargo' | 'rental' | 'service';
export type VendorStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export interface VendorApplication {
  status: VendorStatus;
  submittedAt: string;
  reviewedAt?: string;
  /**
   * Keys of the verification documents on file (e.g. 'cnicPhoto',
   * 'registrationCertificate', 'businessDocument') — names only; the
   * data:image/* payloads stay on the user doc and are never echoed in
   * the profile payload.
   */
  documents?: string[];
}

/**
 * The mode the account is currently operating in (Switch to Driver feature).
 * Distinct from `role`: `role === 'driver'` is a capability granted at
 * approval and is NEVER downgraded by mode switching — an approved driver in
 * passenger mode keeps role='driver' but activeMode='passenger'.
 */
export type ActiveMode = 'passenger' | 'driver';

/**
 * The single business system an account operates in — Driver (rides +
 * courier) XOR Logistics Partner (move cargo). Mutually exclusive:
 * approval guards prevent holding both, and `users/{uid}.operatingRole`
 * records the explicit choice for legacy dual-approved accounts.
 */
export type OperatingRole = 'driver' | 'logistics_partner';

/** Server-authoritative user document shape for GET /v1/auth/me. */
export interface VendorRoleSummary {
  vendorId: string;
  kind: 'rental' | 'service' | 'logistics';
  status: string;
}

export interface UserProfile {
  uid: string;
  phoneNumber: string;
  displayName: string | null;
  role: UserRole;
  driverStatus: DriverStatus;
  activeMode: ActiveMode;
  /**
   * Resolved operating role — explicit `operatingRole` field when set,
   * otherwise derived from held approvals. Null when the account holds
   * both driver and cargo approvals without an explicit choice.
   */
  operatingRole: OperatingRole | null;
  isActive: boolean;
  banned: boolean;
  profileComplete: boolean;
  /** Base64 JPEG data URL (data:image/jpeg;base64,…). Null when unset. */
  avatarData?: string | null;
  /** Per-type partner applications. Absent key = never applied. */
  vendorApplications?: Partial<Record<VendorType, VendorApplication>>;
  /** Marketplace vendor profiles (D-02) — vendors/{uid}_{kind}; never users.role. */
  vendorRoles?: VendorRoleSummary[];
}

export interface AuthenticatedCaller {
  uid: string;
  phoneNumber: string | null;
  email: string | null;
  disabled: boolean;
  /** Token `auth_time` claim (seconds since epoch) — D-09 step-up freshness. */
  authTimeSec?: number | null;
}
