import '../../domain/entities/user_profile.dart';

/// Data-transfer object for the `GET /v1/auth/me` response.
///
/// Response contract: `docs/architecture-final/04-api-contracts.md` §23.
class UserProfileModel {
  const UserProfileModel({
    required this.uid,
    required this.phoneNumber,
    this.displayName,
    this.role,
    this.driverStatus,
    this.activeMode,
    this.operatingRole,
    this.isActive = true,
    this.banned = false,
    this.profileComplete = false,
    this.avatarData,
    this.vendorApplications = const {},
  });

  factory UserProfileModel.fromJson(Map<String, dynamic> json) {
    return UserProfileModel(
      uid: json['uid'] as String,
      phoneNumber: json['phoneNumber'] as String? ?? '',
      displayName: json['displayName'] as String?,
      role: json['role'] as String?,
      driverStatus: json['driverStatus'] as String?,
      activeMode: json['activeMode'] as String?,
      operatingRole: json['operatingRole'] as String?,
      isActive: json['isActive'] as bool? ?? true,
      banned: json['banned'] as bool? ?? false,
      // Read verbatim from the server; never recomputed from role/isActive.
      // Absent means false, which routes the user to onboarding rather than
      // granting access to home.
      profileComplete: json['profileComplete'] as bool? ?? false,
      avatarData: json['avatarData'] as String?,
      vendorApplications: _parseVendorApplications(
        json['vendorApplications'],
        vendorRoles: json['vendorRoles'],
      ),
    );
  }

  /// Flattens `{type: {status, submittedAt, reviewedAt?}}` → `{type: status}`.
  /// Only the status drives client gating; unknown types/statuses drop.
  ///
  /// The D-02 `vendors/{uid}_{kind}` model travels separately as
  /// `vendorRoles: [{kind, status}]` and wins per-kind over the legacy
  /// vendorApplications map (rental/service/logistics). Its waiting states
  /// (`under_review`, `info_requested`) collapse to 'pending' — for gating
  /// purposes they mean "application in flight, cannot resubmit from
  /// scratch".
  static Map<String, String> _parseVendorApplications(
    Object? raw, {
    Object? vendorRoles,
  }) {
    const statuses = {
      'pending',
      'approved',
      'rejected',
      'suspended',
      'info_requested',
    };
    final out = <String, String>{};
    if (raw is Map) {
      for (final entry in raw.entries) {
        final key = entry.key;
        final value = entry.value;
        if (key is! String || value is! Map) continue;
        final status = value['status'];
        if (status is String && statuses.contains(status)) {
          out[key] = status;
        }
      }
    }
    if (vendorRoles is List) {
      for (final role in vendorRoles) {
        if (role is! Map) continue;
        var kind = role['kind'];
        var status = role['status'];
        if (status == 'under_review') {
          status = 'pending';
        }
        // The D-02 model names the cargo vertical 'logistics'; the app's
        // gating map keys on 'cargo'.
        if (kind == 'logistics') kind = 'cargo';
        if (kind is String &&
            status is String &&
            statuses.contains(status)) {
          out[kind] = status;
        }
      }
    }
    return out;
  }

  final String uid;
  final String phoneNumber;
  final String? displayName;
  final String? role;
  final String? driverStatus;

  /// Server-authoritative mode (Switch to Driver): 'passenger' | 'driver'.
  final String? activeMode;

  /// Server-resolved operating role: 'driver' | 'logistics_partner' | null.
  final String? operatingRole;
  final bool isActive;
  final bool banned;

  /// Server-derived completeness flag. The client does not define the rule.
  final bool profileComplete;

  /// Profile photo as a `data:image/...;base64,...` URL (server-capped).
  final String? avatarData;

  /// Partner applications as type → status ('pending'|'approved'|…).
  final Map<String, String> vendorApplications;

  UserProfile toDomain() => UserProfile(
        uid: uid,
        phoneNumber: phoneNumber,
        displayName: displayName,
        role: role,
        driverStatus: driverStatus,
        activeMode: activeMode,
        operatingRole: operatingRole,
        isActive: isActive,
        banned: banned,
        profileComplete: profileComplete,
        avatarData: avatarData,
        vendorApplications: vendorApplications,
      );
}
