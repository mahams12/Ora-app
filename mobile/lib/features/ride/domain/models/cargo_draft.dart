/// Ora Move — client-side cargo manifest draft.
///
/// Mirrors the server-side `cargo` contract in `parseCargoDetails`; the
/// server remains authoritative — this only drives form validity and the
/// create-ride payload.
library;

import 'passenger_city.dart';

/// Shipment scope: `intracity` stays inside the trip city; `intercity` runs
/// between two cities and additionally requires [CargoDraft.destinationCity].
const kCargoShipmentTypes = <String>{'intracity', 'intercity'};

const kCargoTypes = <String>{
  'general',
  'furniture',
  'electronics',
  'appliances',
  'construction',
  'perishable',
  'documents',
  'other',
};

/// Sender delivery-time preferences — mirror the server contract in
/// `parseCargoDetails` (`asap` default; `custom` requires a future timestamp
/// within 30 days).
const kCargoDeliveryTimePreferences = <String>{
  'asap',
  'within_6h',
  'within_12h',
  'within_24h',
  'custom',
};

String cargoDeliveryTimeLabel(String preference) => switch (preference) {
  'within_6h' => 'Within 6 hours',
  'within_12h' => 'Within 12 hours',
  'within_24h' => 'Within 24 hours',
  'custom' => 'Custom date & time',
  _ => 'As soon as possible',
};

/// Cargo photo cap — mirrors the server (`CARGO_PHOTO_MAX_COUNT`).
const kCargoMaxPhotos = 4;

String cargoTypeLabel(String type) => switch (type) {
  'general' => 'General goods',
  'furniture' => 'Furniture',
  'electronics' => 'Electronics',
  'appliances' => 'Appliances',
  'construction' => 'Construction materials',
  'perishable' => 'Perishable goods',
  'documents' => 'Documents',
  _ => 'Other',
};

String cargoShipmentTypeLabel(String type) => switch (type) {
  'intercity' => 'Intercity',
  _ => 'Intracity',
};

/// Displayed limits — keep in sync with server caps in `parseCargoDetails`
/// (weight ≤ 30000 kg, packages 1–500, each side ≤ 2000 cm).
const kCargoMaxWeightKg = 30000.0;
const kCargoMaxPackageCount = 500;
const kCargoMaxDimensionCm = 2000.0;

class CargoDraft {
  const CargoDraft({
    this.shipmentType = 'intracity',
    this.destinationCity = '',
    this.cargoType = 'general',
    this.weightText = '',
    this.packageCountText = '1',
    this.lengthText = '',
    this.widthText = '',
    this.heightText = '',
    this.description = '',
    this.senderName = '',
    this.senderPhone = '',
    this.receiverName = '',
    this.receiverPhone = '',
    this.pickupInstructions = '',
    this.deliveryInstructions = '',
    this.fragile = false,
    this.heavyCargo = false,
    this.handlingInstructions = '',
    this.deliveryTimePreference = 'asap',
    this.customDeliveryAt,
    this.photoDataUrls = const <String>[],
  });

  /// `intracity` | `intercity`.
  final String shipmentType;

  /// intercity only — destination city slug ([kPassengerCityOptions] ids or
  /// any normalized slug). Empty on intracity.
  final String destinationCity;

  final String cargoType;
  final String weightText;
  final String packageCountText;
  final String lengthText;
  final String widthText;
  final String heightText;
  final String description;
  final String senderName;
  final String senderPhone;
  final String receiverName;
  final String receiverPhone;
  final String pickupInstructions;
  final String deliveryInstructions;
  final bool fragile;
  final bool heavyCargo;
  final String handlingInstructions;

  /// `asap` | `within_6h` | `within_12h` | `within_24h` | `custom`.
  final String deliveryTimePreference;

  /// Required iff [deliveryTimePreference] is `custom` — must be a future
  /// local date/time; serialized to UTC ISO in the API payload.
  final DateTime? customDeliveryAt;

  /// Compressed base64 image data URLs (`data:image/jpeg;base64,…`) picked
  /// from camera/gallery. Max [kCargoMaxPhotos].
  final List<String> photoDataUrls;

  static const _phonePattern = r'^\+?[0-9][0-9\s-]{5,18}$';

  bool get isIntercity => shipmentType == 'intercity';

  String? get destinationCitySlug =>
      normalizePassengerCitySlug(destinationCity);

  double? get weightKg {
    final v = double.tryParse(weightText.trim());
    if (v == null || v <= 0 || v > kCargoMaxWeightKg) return null;
    return v;
  }

  int? get packageCount {
    final v = int.tryParse(packageCountText.trim());
    if (v == null || v < 1 || v > kCargoMaxPackageCount) return null;
    return v;
  }

  double? _dimension(String text) {
    final v = double.tryParse(text.trim());
    if (v == null || v <= 0 || v > kCargoMaxDimensionCm) return null;
    return v;
  }

  double? get lengthCm => _dimension(lengthText);
  double? get widthCm => _dimension(widthText);
  double? get heightCm => _dimension(heightText);

  bool get isSenderPhoneValid =>
      senderPhone.trim().length >= 7 &&
      RegExp(_phonePattern).hasMatch(senderPhone.trim());

  bool get isReceiverPhoneValid =>
      receiverPhone.trim().length >= 7 &&
      RegExp(_phonePattern).hasMatch(receiverPhone.trim());

  /// Intrinsic manifest validity. The intercity "destination ≠ pickup city"
  /// rule also depends on the trip's pricing city — see
  /// [RideRequestUiState.hasValidCargo], which is the submit-time gate.
  bool get isValid =>
      kCargoShipmentTypes.contains(shipmentType) &&
      (!isIntercity || destinationCitySlug != null) &&
      kCargoTypes.contains(cargoType) &&
      weightKg != null &&
      packageCount != null &&
      lengthCm != null &&
      widthCm != null &&
      heightCm != null &&
      description.trim().isNotEmpty &&
      senderName.trim().isNotEmpty &&
      isSenderPhoneValid &&
      receiverName.trim().isNotEmpty &&
      isReceiverPhoneValid &&
      isDeliveryTimeValid;

  /// Custom delivery times must be future-dated (server enforces the same
  /// plus a 30-day horizon).
  bool get isDeliveryTimeValid {
    if (!kCargoDeliveryTimePreferences.contains(deliveryTimePreference)) {
      return false;
    }
    if (deliveryTimePreference != 'custom') return true;
    final at = customDeliveryAt;
    if (at == null) return false;
    return at.isAfter(DateTime.now());
  }

  /// First validation failure message for the blocked banner.
  String? get firstError {
    if (!kCargoShipmentTypes.contains(shipmentType)) {
      return 'Choose a shipment type.';
    }
    if (isIntercity && destinationCitySlug == null) {
      return 'Choose the destination city.';
    }
    if (!kCargoTypes.contains(cargoType)) return 'Choose the cargo type.';
    if (weightKg == null) {
      return 'Enter the cargo weight (up to ${kCargoMaxWeightKg.toInt()} kg).';
    }
    if (packageCount == null) {
      return 'Enter a package count between 1 and $kCargoMaxPackageCount.';
    }
    if (lengthCm == null || widthCm == null || heightCm == null) {
      return 'Enter the package dimensions (length, width, height in cm).';
    }
    if (description.trim().isEmpty) {
      return 'Describe the cargo briefly.';
    }
    if (senderName.trim().isEmpty) return 'Enter the sender name.';
    if (!isSenderPhoneValid) return 'Enter a valid sender phone number.';
    if (receiverName.trim().isEmpty) return 'Enter the receiver name.';
    if (!isReceiverPhoneValid) {
      return 'Enter a valid receiver phone number.';
    }
    if (!isDeliveryTimeValid) {
      return deliveryTimePreference == 'custom'
          ? 'Pick a future cargo pickup date and time.'
          : 'Choose when the driver partner should pick up the cargo.';
    }
    return null;
  }

  CargoDraft copyWith({
    String? shipmentType,
    String? destinationCity,
    String? cargoType,
    String? weightText,
    String? packageCountText,
    String? lengthText,
    String? widthText,
    String? heightText,
    String? description,
    String? senderName,
    String? senderPhone,
    String? receiverName,
    String? receiverPhone,
    String? pickupInstructions,
    String? deliveryInstructions,
    bool? fragile,
    bool? heavyCargo,
    String? handlingInstructions,
    String? deliveryTimePreference,
    DateTime? customDeliveryAt,
    List<String>? photoDataUrls,
    bool clearDestinationCity = false,
    bool clearCustomDeliveryAt = false,
  }) {
    return CargoDraft(
      shipmentType: shipmentType ?? this.shipmentType,
      destinationCity: clearDestinationCity
          ? ''
          : (destinationCity ?? this.destinationCity),
      cargoType: cargoType ?? this.cargoType,
      weightText: weightText ?? this.weightText,
      packageCountText: packageCountText ?? this.packageCountText,
      lengthText: lengthText ?? this.lengthText,
      widthText: widthText ?? this.widthText,
      heightText: heightText ?? this.heightText,
      description: description ?? this.description,
      senderName: senderName ?? this.senderName,
      senderPhone: senderPhone ?? this.senderPhone,
      receiverName: receiverName ?? this.receiverName,
      receiverPhone: receiverPhone ?? this.receiverPhone,
      pickupInstructions: pickupInstructions ?? this.pickupInstructions,
      deliveryInstructions:
          deliveryInstructions ?? this.deliveryInstructions,
      fragile: fragile ?? this.fragile,
      heavyCargo: heavyCargo ?? this.heavyCargo,
      handlingInstructions:
          handlingInstructions ?? this.handlingInstructions,
      deliveryTimePreference:
          deliveryTimePreference ?? this.deliveryTimePreference,
      customDeliveryAt: clearCustomDeliveryAt
          ? null
          : (customDeliveryAt ?? this.customDeliveryAt),
      photoDataUrls: photoDataUrls ?? this.photoDataUrls,
    );
  }

  /// Reverse parser for the Renew-Order prefill — rebuilds a draft from a
  /// persisted server manifest. Unknown/missing fields degrade to draft
  /// defaults; nothing is invented.
  factory CargoDraft.fromApiMap(Map<String, Object?> map) {
    String str(String key) => map[key]?.toString() ?? '';
    String numText(String key) {
      final v = map[key];
      if (v == null) return '';
      if (v is num) {
        return v == v.roundToDouble() && v is! double
            ? v.toInt().toString()
            : v.toString();
      }
      return v.toString();
    }

    final dims = map['dimensionsCm'];
    String dim(String key) {
      if (dims is! Map) return '';
      final v = dims[key];
      return v is num ? v.toString() : '';
    }

    final dt = map['deliveryTime'];
    String preference = 'asap';
    DateTime? customAt;
    if (dt is Map) {
      final p = dt['preference']?.toString();
      if (p != null && kCargoDeliveryTimePreferences.contains(p)) {
        preference = p;
      }
      final raw = dt['customAt']?.toString();
      if (raw != null) {
        customAt = DateTime.tryParse(raw)?.toLocal();
      }
    }

    final photos = <String>[];
    final rawPhotos = map['photos'];
    if (rawPhotos is List) {
      for (final entry in rawPhotos) {
        if (entry is String && entry.startsWith('data:image/')) {
          photos.add(entry);
        }
      }
    }

    return CargoDraft(
      shipmentType: kCargoShipmentTypes.contains(str('shipmentType'))
          ? str('shipmentType')
          : 'intracity',
      destinationCity: str('destinationCity'),
      cargoType: kCargoTypes.contains(str('cargoType'))
          ? str('cargoType')
          : 'general',
      weightText: numText('weightKg'),
      packageCountText: numText('packageCount'),
      lengthText: dim('lengthCm'),
      widthText: dim('widthCm'),
      heightText: dim('heightCm'),
      description: str('description'),
      senderName: str('senderName'),
      senderPhone: str('senderPhone'),
      receiverName: str('receiverName'),
      receiverPhone: str('receiverPhone'),
      pickupInstructions: str('pickupInstructions'),
      deliveryInstructions: str('deliveryInstructions'),
      fragile: map['fragile'] == true,
      heavyCargo: map['heavyCargo'] == true,
      handlingInstructions: str('handlingInstructions'),
      deliveryTimePreference: preference,
      customDeliveryAt: customAt,
      photoDataUrls: photos,
    );
  }

  /// True when the passenger entered anything beyond the defaults — the
  /// compose-draft `hasContent` check uses it so a manifest-only draft
  /// still persists.
  bool get hasUserContent =>
      shipmentType != 'intracity' ||
      destinationCity.isNotEmpty ||
      cargoType != 'general' ||
      weightText.isNotEmpty ||
      packageCountText != '1' ||
      lengthText.isNotEmpty ||
      widthText.isNotEmpty ||
      heightText.isNotEmpty ||
      description.isNotEmpty ||
      senderName.isNotEmpty ||
      senderPhone.isNotEmpty ||
      receiverName.isNotEmpty ||
      receiverPhone.isNotEmpty ||
      pickupInstructions.isNotEmpty ||
      deliveryInstructions.isNotEmpty ||
      fragile ||
      heavyCargo ||
      handlingInstructions.isNotEmpty ||
      deliveryTimePreference != 'asap' ||
      customDeliveryAt != null ||
      photoDataUrls.isNotEmpty;

  /// Compose-draft serialization — stores the raw edit fields verbatim
  /// (unvalidated text, in-progress typing), unlike [toApiMap] which emits
  /// the parsed/validated server payload.
  Map<String, Object?> toDraftJson() => {
    'shipmentType': shipmentType,
    'destinationCity': destinationCity,
    'cargoType': cargoType,
    'weightText': weightText,
    'packageCountText': packageCountText,
    'lengthText': lengthText,
    'widthText': widthText,
    'heightText': heightText,
    'description': description,
    'senderName': senderName,
    'senderPhone': senderPhone,
    'receiverName': receiverName,
    'receiverPhone': receiverPhone,
    'pickupInstructions': pickupInstructions,
    'deliveryInstructions': deliveryInstructions,
    'fragile': fragile,
    'heavyCargo': heavyCargo,
    'handlingInstructions': handlingInstructions,
    'deliveryTimePreference': deliveryTimePreference,
    'customDeliveryAt': customDeliveryAt?.toIso8601String(),
    'photoDataUrls': photoDataUrls,
  };

  /// Tolerant reverse of [toDraftJson] — unknown/missing fields degrade to
  /// draft defaults; strings are capped so a corrupt payload can't restore
  /// something the manifest contract would never produce.
  static CargoDraft? tryFromDraftJson(Object? raw) {
    if (raw is! Map) return null;
    String str(String key, [int max = 500]) {
      final v = raw[key];
      return v is String ? v.substring(0, v.length.clamp(0, max)) : '';
    }

    final shipmentType = str('shipmentType', 20);
    final cargoType = str('cargoType', 40);
    final preference = str('deliveryTimePreference', 20);
    final photos = <String>[];
    final rawPhotos = raw['photoDataUrls'];
    if (rawPhotos is List) {
      for (final entry in rawPhotos) {
        if (entry is String && entry.startsWith('data:image/')) {
          photos.add(entry);
        }
      }
    }
    final customAtRaw = raw['customDeliveryAt'];
    return CargoDraft(
      shipmentType: kCargoShipmentTypes.contains(shipmentType)
          ? shipmentType
          : 'intracity',
      destinationCity: str('destinationCity', 80),
      cargoType: kCargoTypes.contains(cargoType) ? cargoType : 'general',
      weightText: str('weightText', 20),
      packageCountText: str('packageCountText', 20),
      lengthText: str('lengthText', 20),
      widthText: str('widthText', 20),
      heightText: str('heightText', 20),
      description: str('description'),
      senderName: str('senderName', 120),
      senderPhone: str('senderPhone', 32),
      receiverName: str('receiverName', 120),
      receiverPhone: str('receiverPhone', 32),
      pickupInstructions: str('pickupInstructions'),
      deliveryInstructions: str('deliveryInstructions'),
      fragile: raw['fragile'] == true,
      heavyCargo: raw['heavyCargo'] == true,
      handlingInstructions: str('handlingInstructions'),
      deliveryTimePreference:
          kCargoDeliveryTimePreferences.contains(preference)
          ? preference
          : 'asap',
      customDeliveryAt: customAtRaw is String
          ? DateTime.tryParse(customAtRaw)?.toLocal()
          : null,
      photoDataUrls: photos,
    );
  }

  /// API payload — matches the server `cargo` contract exactly.
  Map<String, Object?> toApiMap() {
    return {
      'shipmentType': shipmentType,
      if (isIntercity) 'destinationCity': destinationCitySlug,
      'cargoType': cargoType,
      'weightKg': weightKg,
      'packageCount': packageCount,
      'dimensionsCm': <String, Object?>{
        'lengthCm': lengthCm,
        'widthCm': widthCm,
        'heightCm': heightCm,
      },
      'description': description.trim(),
      'senderName': senderName.trim(),
      'senderPhone': senderPhone.trim(),
      'receiverName': receiverName.trim(),
      'receiverPhone': receiverPhone.trim(),
      if (pickupInstructions.trim().isNotEmpty)
        'pickupInstructions': pickupInstructions.trim(),
      if (deliveryInstructions.trim().isNotEmpty)
        'deliveryInstructions': deliveryInstructions.trim(),
      'fragile': fragile,
      'heavyCargo': heavyCargo,
      if (handlingInstructions.trim().isNotEmpty)
        'handlingInstructions': handlingInstructions.trim(),
      'deliveryTime': <String, Object?>{
        'preference': deliveryTimePreference,
        if (deliveryTimePreference == 'custom' && customDeliveryAt != null)
          'customAt': customDeliveryAt!.toUtc().toIso8601String(),
      },
      if (photoDataUrls.isNotEmpty) 'photos': photoDataUrls,
    };
  }
}
