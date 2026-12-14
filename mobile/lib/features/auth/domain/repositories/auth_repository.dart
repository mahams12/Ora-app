import '../entities/auth_user.dart';
import '../entities/otp_session.dart';
import '../entities/phone_verification_result.dart';
import '../entities/user_profile.dart';

/// Domain contract for authentication operations.
///
/// Concrete implementations live in the data layer and are hidden behind
/// this interface.  ViewModels and use cases depend only on this interface.
///
/// Rules enforced here:
/// - All [AppFailure] variants are thrown by the implementation; callers
///   catch them in use cases and map to UI states.
/// - Token management and Firebase internals must NOT leak to callers.
abstract interface class AuthRepository {
  /// Stream of the currently authenticated [AuthUser], or null when
  /// unauthenticated.  Source of truth is Firebase Auth state.
  Stream<AuthUser?> get authStateChanges;

  /// Returns the current authenticated user or null (synchronous snapshot).
  Future<AuthUser?> getCurrentUser();

  /// Requests an OTP for [phoneE164] (E.164 format, e.g. '+923001234567').
  ///
  /// Returns [PhoneCodeSent] for the manual SMS path, or [PhoneAutoSignedIn]
  /// when Android auto-retrieval already signed the user in.
  Future<PhoneVerificationResult> requestOtp({required String phoneE164});

  /// Verifies [otpCode] against the active [session].
  ///
  /// On success, Firebase Auth signs in and the updated [AuthUser] is returned.
  /// Backend registration happens once in [ResolveAuthProfileUseCase].
  ///
  /// Throws [InvalidOtpFailure], [OtpExpiredFailure], [TooManyAttemptsFailure],
  /// [AccountDisabledFailure].
  Future<AuthUser> verifyOtp({
    required OtpSession session,
    required String otpCode,
  });

  /// Requests a new OTP for the same phone in [session].
  Future<PhoneVerificationResult> resendOtp({required OtpSession session});

  /// Restores an existing session from secure storage on app restart.
  ///
  /// Returns the current [AuthUser] if the stored Firebase token is valid
  /// (or was successfully refreshed).  Returns null if no session exists or
  /// refresh failed.
  Future<AuthUser?> restoreSession();

  /// Forces a Firebase ID-token refresh.
  ///
  /// Throws [SessionExpiredFailure] when Firebase cannot refresh.
  Future<String> refreshToken();

  /// Loads the canonical profile for the signed-in user (`GET /v1/auth/me`).
  /// [uid] is ignored by the API; identity comes from the bearer token.
  Future<UserProfile> getUserProfile({required String uid});

  /// Registers a new user document on the backend after first sign-in.
  /// Failures propagate — callers must not swallow them.
  Future<void> registerUser({required String uid});

  /// Updates the authenticated user's displayName (`PATCH /v1/auth/profile`).
  Future<UserProfile> updateDisplayName({required String displayName});

  /// Updates displayName and/or profile photo (`PATCH /v1/auth/profile`).
  /// [avatarData] is a `data:image/...;base64,...` URL; pass [clearAvatar]
  /// to remove the stored photo. When neither is given the photo is untouched.
  Future<UserProfile> updateProfile({
    required String displayName,
    String? avatarData,
    bool clearAvatar = false,
  });

  /// Switches the server-authoritative operating mode (`POST /v1/auth/mode`).
  /// [mode] is 'passenger' or 'driver'. Throws AppFailure.conflict with codes
  /// DRIVER_ONBOARDING_REQUIRED / DRIVER_APPROVAL_PENDING / ACTIVE_JOB, or
  /// AppFailure.forbidden for DRIVER_SUSPENDED.
  Future<UserProfile> switchMode({required String mode});

  /// Selects the account's single operating role (`POST /v1/auth/operating-role`).
  /// [role] is 'driver' or 'logistics_partner'. Only meaningful for legacy
  /// dual-approved accounts — single-role accounts resolve implicitly.
  /// Throws AppFailure.conflict with OPERATING_ROLE_LOCKED, or
  /// AppFailure.forbidden with OPERATING_ROLE_NOT_HELD.
  Future<UserProfile> setOperatingRole({required String role});

  /// Submits a partner application (`POST /v1/auth/vendor-application`).
  /// [type] is 'cargo' | 'rental' | 'service'. Returns the updated profile —
  /// the server always answers with status 'pending' on a new application.
  /// [documents] maps document slot names ('registrationCertificate',
  /// 'cnicPhoto', 'businessDocument') to bounded data:image/* URLs; the
  /// server validates the fixed slot set and per-file/aggregate caps.
  Future<UserProfile> submitVendorApplication({
    required String type,
    Map<String, dynamic>? details,
    String? vehiclePhotoData,
    Map<String, String>? documents,
  });

  /// Submits a D-02 vendor application (`POST /v1/vendors/onboarding`) for
  /// the moderated vendors/{uid}_{kind} model. The caller refreshes /me to
  /// pick up the new vendorRoles entry (status → pending).
  Future<void> submitVendorOnboarding({required Map<String, dynamic> body});

  /// Submits the first-time driver application (`POST /v1/drivers/onboarding`).
  /// Returns the raw response (`data.driverStatus`).
  Future<Map<String, dynamic>> submitDriverOnboarding({
    required String vehicleType,
    String? vehicleModel,
    String? plateNumber,
    String? homeCity,
  });

  /// Clears all auth state: Firebase sign-out, secure storage wipe.
  Future<void> logout();
}
