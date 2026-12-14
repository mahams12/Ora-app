import '../../../domain/entities/ride.dart';

/// Typed, never-throwing access to the server-built offer driverSnapshot for
/// the Logistics offers experience. Null/empty when the backend has no real
/// value — the UI must never invent vehicle facts, names or ratings.
class LogisticsPartnerSnapshot {
  const LogisticsPartnerSnapshot({
    required this.displayName,
    required this.ratingAverage,
    required this.ratingCount,
    required this.profilePhotoUrl,
    required this.vehiclePhotoUrl,
    required this.vehicleMake,
    required this.vehicleModel,
    required this.vehicleYear,
    required this.plateNumber,
    required this.vehicleCategory,
    required this.vehicleCapacity,
    required this.isVerified,
  });

  final String? displayName;
  final double? ratingAverage;
  final int ratingCount;
  final String? profilePhotoUrl;
  final String? vehiclePhotoUrl;
  final String? vehicleMake;
  final String? vehicleModel;
  final int? vehicleYear;
  final String? plateNumber;
  final String? vehicleCategory;
  final String? vehicleCapacity;

  /// Verified = the partner exists in the server snapshot at all — offers can
  /// only be created by backend-approved logistics partners, so presence of a
  /// snapshot is itself the verification proof.
  final bool isVerified;

  static String? _str(Object? v) {
    if (v is String && v.trim().isNotEmpty) return v.trim();
    return null;
  }

  factory LogisticsPartnerSnapshot.fromOffer(RideOffer offer) {
    final snap = offer.driverSnapshot;
    if (snap == null) {
      return const LogisticsPartnerSnapshot(
        displayName: null,
        ratingAverage: null,
        ratingCount: 0,
        profilePhotoUrl: null,
        vehiclePhotoUrl: null,
        vehicleMake: null,
        vehicleModel: null,
        vehicleYear: null,
        plateNumber: null,
        vehicleCategory: null,
        vehicleCapacity: null,
        isVerified: false,
      );
    }
    final rawVehicle = snap['vehicle'];
    final vehicle = rawVehicle is Map
        ? Map<String, Object?>.from(
            rawVehicle.map((k, v) => MapEntry(k.toString(), v)),
          )
        : const <String, Object?>{};
    final rawRating = snap['ratingAverage'];
    final rawCount = snap['ratingCount'];
    return LogisticsPartnerSnapshot(
      displayName: _str(snap['displayName']),
      ratingAverage: rawRating is num ? rawRating.toDouble() : null,
      ratingCount: rawCount is num ? rawCount.toInt() : 0,
      profilePhotoUrl: _str(snap['profilePhotoUrl']),
      vehiclePhotoUrl: _str(snap['vehiclePhotoUrl']),
      vehicleMake: _str(vehicle['make']),
      vehicleModel: _str(vehicle['model']),
      vehicleYear: vehicle['year'] is num
          ? (vehicle['year'] as num).toInt()
          : null,
      plateNumber: _str(vehicle['plateNumber']),
      vehicleCategory: _str(vehicle['category']),
      vehicleCapacity: _str(vehicle['capacity']),
      isVerified: true,
    );
  }

  /// "Suzuki Loader" style label — make + category/model, real fields only.
  String? get vehicleLabel {
    final parts = <String>[
      if (vehicleMake != null) vehicleMake!,
      if (vehicleModel != null)
        vehicleModel!
      else if (vehicleCategory != null)
        _prettifyCategory(vehicleCategory!),
    ];
    if (parts.isEmpty) return null;
    return parts.join(' ');
  }

  static String _prettifyCategory(String raw) {
    final cleaned = raw.replaceFirst('move_', '').replaceAll('_', ' ').trim();
    if (cleaned.isEmpty) return cleaned;
    return cleaned[0].toUpperCase() + cleaned.substring(1);
  }
}

/// Whether an offer is a partner counter-offer (vs accepting the passenger's
/// own price). Drives the strikethrough previous-amount treatment.
bool isPartnerCounterOffer(RideOffer offer) =>
    offer.type.toUpperCase() == 'DRIVER_COUNTEROFFER';

String? cargoPickupTimePreference(Map<String, dynamic>? cargo) {
  if (cargo == null) return null;
  final nested = cargo['deliveryTime'];
  if (nested is Map) {
    final pref = nested['preference'];
    if (pref is String && pref.isNotEmpty) return pref;
  }
  final flat = cargo['deliveryTimePreference'];
  if (flat is String && flat.isNotEmpty) return flat;
  return null;
}
