import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../app/di/providers.dart';
import '../../../../core/errors/failure_mapper.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../saved_places/domain/entities/passenger_places.dart';
import '../../../saved_places/presentation/view_models/passenger_places_view_model.dart';
import '../../domain/entities/ride.dart';
import '../../domain/models/cargo_draft.dart';
import '../../domain/models/delivery_stop_draft.dart';
import '../../domain/models/parcel_draft.dart';
import '../../domain/models/passenger_city.dart';
import '../../domain/models/resolved_passenger_location.dart';
import '../../domain/models/ride_category_option.dart';
import '../../domain/models/ride_compose_draft.dart';
import '../../domain/ports/device_location_port.dart';
import '../../domain/ports/place_search_port.dart';
import '../../domain/ports/pricing_estimate_port.dart';
import '../../domain/ports/ride_compose_draft_store.dart';
import '../../domain/use_cases/ride_use_cases.dart';
import '../offers/offer_display.dart';

/// Pricing fields come from POST /v1/pricing/estimate (Phase 5C).
/// Coordinates come from passenger-confirmed locations (Phase 4A).
/// Tests may inject capabilities via [rideRequestCapabilitiesProvider].
class RideRequestCapabilities {
  const RideRequestCapabilities({
    this.pricingSnapshotId,
    this.passengerOfferMinor,
    this.resolvedPickup,
    this.resolvedDestination,
  });

  final String? pricingSnapshotId;
  final int? passengerOfferMinor;
  final LatLngPoint? resolvedPickup;
  final LatLngPoint? resolvedDestination;

  bool get hasPricing =>
      pricingSnapshotId != null &&
      pricingSnapshotId!.isNotEmpty &&
      passengerOfferMinor != null &&
      passengerOfferMinor! > 0;

  bool get hasResolvedLocations =>
      resolvedPickup != null && resolvedDestination != null;

  bool get canCreateRide => hasPricing && hasResolvedLocations;

  RideRequestCapabilities withResolvedLocations({
    LatLngPoint? pickup,
    LatLngPoint? destination,
  }) {
    return RideRequestCapabilities(
      pricingSnapshotId: pricingSnapshotId,
      passengerOfferMinor: passengerOfferMinor,
      resolvedPickup: pickup,
      resolvedDestination: destination,
    );
  }
}

/// Empty until a live estimate succeeds (or a test override injects pricing).
final rideRequestCapabilitiesProvider = Provider<RideRequestCapabilities>(
  (ref) => const RideRequestCapabilities(),
);

enum RideRequestPhase { compose, review, submitting, created, error, blocked }

enum RideRequestBlockReason {
  incomplete,
  pricingUnavailable,
  locationUnavailable,
  parcelIncomplete,
  cargoIncomplete,
}

/// Service kinds this UI exposes. Backend validates `ride|courier|intercity|move`.
const kRideRequestServiceTypes = <String>{
  'ride',
  'intercity',
  'courier',
  'buy_deliver',
};

/// `move` is seedable via deep link only (logistics vehicle picker →
/// ?service=move) and stays out of the passenger service chips.
const kRideRequestSeedableServiceTypes = <String>{
  ...kRideRequestServiceTypes,
  'move',
  'women_only',
};

/// Ora Courier — vehicle classes a sender may request (inDrive-style).
/// Backend validates the same set; keep in sync with COURIER_VEHICLES.
const kCourierVehicleOptions = ['bike', 'car', 'rickshaw'];

String courierVehicleLabel(String vehicle) => switch (vehicle) {
  'bike' => 'Bike',
  'car' => 'Car',
  'rickshaw' => 'Rickshaw',
  _ => 'Any vehicle',
};

IconData courierVehicleIcon(String vehicle) => switch (vehicle) {
  'bike' => Icons.two_wheeler_outlined,
  'car' => Icons.directions_car_outlined,
  'rickshaw' => Icons.electric_rickshaw_outlined,
  _ => Icons.local_shipping_outlined,
};

String rideRequestServiceTypeLabel(String serviceType) => switch (serviceType) {
  'intercity' => 'Intercity',
  'courier' => 'Send parcel',
  'buy_deliver' => 'Buy & Deliver',
  'move' => 'Move cargo',
  _ => 'City ride',
};

enum LocationField { pickup, destination }

class RideRequestUiState {
  const RideRequestUiState({
    this.phase = RideRequestPhase.compose,
    this.pickupText = '',
    this.destinationText = '',
    this.categoryId = 'easy',
    this.moveVehicleOptionId,
    this.serviceType = 'ride',
    this.womenOnly = false,
    this.paymentMethod = 'CASH',
    this.blockReason,
    this.errorMessage,
    this.createdRide,
    this.pickupSuggestions = const [],
    this.destinationSuggestions = const [],
    this.proposedPickup,
    this.proposedDestination,
    this.confirmedPickup,
    this.confirmedDestination,
    this.pickupBusy = false,
    this.destinationBusy = false,
    this.pickupLookupError,
    this.destinationLookupError,
    this.pickupNameUnresolved = false,
    this.destinationNameUnresolved = false,
    this.pinAdjustTarget,
    this.citySlug,
    this.pricingStatus = PricingStatus.idle,
    this.pricingEstimate,
    this.pricingFailureKind,
    this.pricingFailureMessage,
    this.passengerOfferMinor,
    this.passengerOfferDraftText = '',
    this.passengerOfferError,
    this.parcel = const ParcelDraft(),
    this.cargo = const CargoDraft(),
    this.courierVehicle = 'bike',
    this.stops = const [],
    this.shoppingBudgetText = '',
    this.attestationAccepted = false,
    this.maxStops = 5,
    this.maxShoppingBudgetMinor = 300000,
    this.deliveryConfigLoaded = false,
  });

  final RideRequestPhase phase;
  final String pickupText;
  final String destinationText;
  final String categoryId;

  /// Ora Move — which merged Vehicle-type option is selected. Internal
  /// options reuse their `move_*` id; external catalogue groups keep their
  /// own id (e.g. `trailers`) while [categoryId] carries the mapped
  /// MOVE_VEHICLES class sent to the backend. Null → derived from
  /// [categoryId] (draft restores / server-synced state).
  final String? moveVehicleOptionId;

  /// Backend-supported service kind sent on estimate + create
  /// (`ride` | `intercity`; courier/move stay unexposed in this UI).
  final String serviceType;

  /// Women-Only rides — a `ride` request restricted to admin-flagged women
  /// drivers. Seeded via `?service=women_only`; sent as `womenOnly: true`
  /// on create while [serviceType] stays `ride`.
  final bool womenOnly;
  final String paymentMethod;
  final RideRequestBlockReason? blockReason;
  final String? errorMessage;
  final Ride? createdRide;

  final List<PlaceSuggestion> pickupSuggestions;
  final List<PlaceSuggestion> destinationSuggestions;
  final ResolvedPassengerLocation? proposedPickup;
  final ResolvedPassengerLocation? proposedDestination;
  final ResolvedPassengerLocation? confirmedPickup;
  final ResolvedPassengerLocation? confirmedDestination;
  final bool pickupBusy;
  final bool destinationBusy;
  final String? pickupLookupError;
  final String? destinationLookupError;

  /// GPS pickup resolved coordinates but reverse-geocode found no place name —
  /// coordinates remain authoritative; the proposal shows a retry affordance.
  final bool pickupNameUnresolved;

  /// Map-pin destination resolved coordinates but no place name — same honest
  /// retry affordance as pickup (destinations can only be unnamed via map pin).
  final bool destinationNameUnresolved;

  /// MAP-PIN-ADJUST: when set, the next map tap sets this endpoint's proposed
  /// coordinates. Null = normal map interaction. UI-only; never persisted.
  final LocationField? pinAdjustTarget;

  final String? citySlug;
  final PricingStatus pricingStatus;
  final PricingEstimate? pricingEstimate;
  final PricingFailureKind? pricingFailureKind;
  final String? pricingFailureMessage;

  /// Last **valid** passenger offer in paisas (server bounds). Null if draft invalid.
  final int? passengerOfferMinor;

  /// Editable draft (whole PKR rupees text). Synced from estimate; not clamped.
  final String passengerOfferDraftText;

  /// Validation message for the draft; null when draft is valid.
  final String? passengerOfferError;

  /// Ora Courier — parcel manifest draft (only meaningful when
  /// [serviceType] == 'courier').
  final ParcelDraft parcel;

  /// Ora Move — cargo manifest draft (only meaningful when
  /// [serviceType] == 'move').
  final CargoDraft cargo;

  /// Ora Courier — sender-requested vehicle class (`bike|car|rickshaw`).
  /// Dispatch only invites matching drivers; backend re-validates at offer.
  final String courierVehicle;

  /// Ora Courier v2 — intermediate waypoints between pickup and
  /// destination (PICKUP/DROPOFF for courier, SHOP for buy_deliver).
  final List<DeliveryStopDraft> stops;

  /// buy_deliver — total shopping budget in whole rupees (text draft).
  final String shoppingBudgetText;

  /// buy_deliver — restricted-items attestation (server requires true).
  final bool attestationAccepted;

  /// Server-driven limits from GET /v1/delivery-config (defaults applied
  /// until the fetch lands so the UI never blocks on it).
  final int maxStops;
  final int maxShoppingBudgetMinor;
  final bool deliveryConfigLoaded;

  bool get isCourier => serviceType == 'courier';
  bool get isWomenOnly => womenOnly && serviceType == 'ride';
  bool get isBuyDeliver => serviceType == 'buy_deliver';
  bool get isDelivery => isCourier || isBuyDeliver;

  /// Ora Move — cargo booking (`serviceType == 'move'`, deep-link seeded).
  bool get isMove => serviceType == 'move';

  /// Ora Courier — create must include a complete parcel manifest.
  bool get hasValidParcel => !isCourier || parcel.isValid;

  /// Ora Move — create must include a complete cargo manifest; an intercity
  /// shipment must also target a city different from the pickup city.
  bool get hasValidCargo {
    if (!isMove) return true;
    if (!cargo.isValid) return false;
    final pickupCity = citySlug;
    if (cargo.isIntercity &&
        pickupCity != null &&
        cargo.destinationCitySlug == pickupCity) {
      return false;
    }
    return true;
  }

  /// Intermediate stop capacity: pickup + destination + [stops] ≤ maxStops.
  /// buy_deliver derives its origin from the first SHOP stop, so only the
  /// destination endpoint sits outside [stops].
  bool get canAddStop =>
      stops.length < (isBuyDeliver ? maxStops : maxStops - 2);

  /// Every stop draft must have resolved coordinates; SHOP drafts also need
  /// at least one valid item line.
  bool get allStopsValid => stops.every((s) => s.isValid);

  /// buy_deliver — at least one SHOP stop, a positive budget within the
  /// configured cap, and the restricted-items attestation.
  int? get shoppingBudgetMinor {
    final parsed = int.tryParse(shoppingBudgetText.trim());
    if (parsed == null || parsed <= 0) return null;
    return parsed * 100;
  }

  bool get hasValidShopping {
    if (!isBuyDeliver) return true;
    final budget = shoppingBudgetMinor;
    return stops.any((s) => s.type == 'SHOP' && s.isValid) &&
        budget != null &&
        budget <= maxShoppingBudgetMinor &&
        attestationAccepted;
  }

  /// Stop/shopping completeness gate used by canSubmitRideRequest.
  bool get hasValidDeliveryItinerary => allStopsValid && hasValidShopping;

  bool get hasPickupText => pickupText.trim().isNotEmpty;
  bool get hasDestinationText => destinationText.trim().isNotEmpty;

  bool get hasConfirmedPickup => confirmedPickup != null;
  bool get hasConfirmedDestination => confirmedDestination != null;

  /// Review requires passenger-confirmed coordinates (not free text alone).
  /// Freight bookings must also pick a concrete mode — the bare `freight`
  /// group id from the hub card is not a submittable request category on
  /// the passenger path (air / rail / sea each price + dispatch on their
  /// own category).
  bool get canAdvanceToReview =>
      hasConfirmedPickup &&
      hasConfirmedDestination &&
      !(isMove && categoryId == 'freight');

  bool get hasUsablePricing {
    final estimate = pricingEstimate;
    if (pricingStatus != PricingStatus.success || estimate == null) {
      return false;
    }
    if (estimate.pricingSnapshotId.trim().isEmpty) return false;
    return !estimate.isExpiredAt(DateTime.now().toUtc());
  }

  /// True when draft parses to an in-bound offer for the current snapshot.
  bool get hasValidPassengerOffer {
    if (!hasUsablePricing || pricingEstimate == null) return false;
    if (passengerOfferMinor == null || passengerOfferMinor! <= 0) return false;
    if (passengerOfferError != null) return false;
    final estimate = pricingEstimate!;
    return passengerOfferMinor! >= estimate.offerBoundMinMinor &&
        passengerOfferMinor! <= estimate.offerBoundMaxMinor;
  }

  String? get pricingDisplayError {
    if (pricingStatus == PricingStatus.success ||
        pricingStatus == PricingStatus.idle ||
        pricingStatus == PricingStatus.loading) {
      return null;
    }
    return pricingFailureMessage ??
        'Pricing isn\'t available right now. Please try again later.';
  }

  RideCategoryOption get selectedCategory =>
      (isMove ? moveCategoryById(categoryId) : rideCategoryById(categoryId)) ??
      (isMove ? kMoveCategoryOptions[3] : kRideCategoryOptions[2]);

  /// Ora Move — id of the selected Vehicle-type row in the merged option
  /// list (internal `move_*` ids and external catalogue group ids share the
  /// space; falls back to [categoryId] when no explicit option was picked).
  String get selectedMoveOptionId => moveVehicleOptionId ?? categoryId;

  RideRequestUiState copyWith({
    RideRequestPhase? phase,
    String? pickupText,
    String? destinationText,
    String? categoryId,
    String? moveVehicleOptionId,
    String? serviceType,
    bool? womenOnly,
    String? paymentMethod,
    RideRequestBlockReason? blockReason,
    String? errorMessage,
    Ride? createdRide,
    List<PlaceSuggestion>? pickupSuggestions,
    List<PlaceSuggestion>? destinationSuggestions,
    ResolvedPassengerLocation? proposedPickup,
    ResolvedPassengerLocation? proposedDestination,
    ResolvedPassengerLocation? confirmedPickup,
    ResolvedPassengerLocation? confirmedDestination,
    bool? pickupBusy,
    bool? destinationBusy,
    String? pickupLookupError,
    String? destinationLookupError,
    bool? pickupNameUnresolved,
    bool? destinationNameUnresolved,
    LocationField? pinAdjustTarget,
    String? citySlug,
    PricingStatus? pricingStatus,
    PricingEstimate? pricingEstimate,
    PricingFailureKind? pricingFailureKind,
    String? pricingFailureMessage,
    int? passengerOfferMinor,
    String? passengerOfferDraftText,
    String? passengerOfferError,
    ParcelDraft? parcel,
    CargoDraft? cargo,
    String? courierVehicle,
    List<DeliveryStopDraft>? stops,
    String? shoppingBudgetText,
    bool? attestationAccepted,
    int? maxStops,
    int? maxShoppingBudgetMinor,
    bool? deliveryConfigLoaded,
    bool clearMoveVehicleOption = false,
    bool clearBlock = false,
    bool clearError = false,
    bool clearCreated = false,
    bool clearProposedPickup = false,
    bool clearProposedDestination = false,
    bool clearConfirmedPickup = false,
    bool clearConfirmedDestination = false,
    bool clearPickupSuggestions = false,
    bool clearDestinationSuggestions = false,
    bool clearPickupLookupError = false,
    bool clearDestinationLookupError = false,
    bool clearPickupNameUnresolved = false,
    bool clearDestinationNameUnresolved = false,
    bool clearPinAdjustTarget = false,
    bool clearCitySlug = false,
    bool clearPricing = false,
    bool clearPassengerOffer = false,
    bool clearPassengerOfferDraft = false,
    bool clearPassengerOfferError = false,
  }) {
    return RideRequestUiState(
      phase: phase ?? this.phase,
      pickupText: pickupText ?? this.pickupText,
      destinationText: destinationText ?? this.destinationText,
      categoryId: categoryId ?? this.categoryId,
      moveVehicleOptionId: clearMoveVehicleOption
          ? null
          : (moveVehicleOptionId ?? this.moveVehicleOptionId),
      serviceType: serviceType ?? this.serviceType,
      womenOnly: womenOnly ?? this.womenOnly,
      paymentMethod: paymentMethod ?? this.paymentMethod,
      blockReason: clearBlock ? null : (blockReason ?? this.blockReason),
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      createdRide: clearCreated ? null : (createdRide ?? this.createdRide),
      pickupSuggestions: clearPickupSuggestions
          ? const []
          : (pickupSuggestions ?? this.pickupSuggestions),
      destinationSuggestions: clearDestinationSuggestions
          ? const []
          : (destinationSuggestions ?? this.destinationSuggestions),
      proposedPickup: clearProposedPickup
          ? null
          : (proposedPickup ?? this.proposedPickup),
      proposedDestination: clearProposedDestination
          ? null
          : (proposedDestination ?? this.proposedDestination),
      confirmedPickup: clearConfirmedPickup
          ? null
          : (confirmedPickup ?? this.confirmedPickup),
      confirmedDestination: clearConfirmedDestination
          ? null
          : (confirmedDestination ?? this.confirmedDestination),
      pickupBusy: pickupBusy ?? this.pickupBusy,
      destinationBusy: destinationBusy ?? this.destinationBusy,
      pickupLookupError: clearPickupLookupError
          ? null
          : (pickupLookupError ?? this.pickupLookupError),
      destinationLookupError: clearDestinationLookupError
          ? null
          : (destinationLookupError ?? this.destinationLookupError),
      pickupNameUnresolved: clearPickupNameUnresolved
          ? false
          : (pickupNameUnresolved ?? this.pickupNameUnresolved),
      destinationNameUnresolved: clearDestinationNameUnresolved
          ? false
          : (destinationNameUnresolved ?? this.destinationNameUnresolved),
      pinAdjustTarget: clearPinAdjustTarget
          ? null
          : (pinAdjustTarget ?? this.pinAdjustTarget),
      citySlug: clearCitySlug ? null : (citySlug ?? this.citySlug),
      pricingStatus: clearPricing
          ? PricingStatus.idle
          : (pricingStatus ?? this.pricingStatus),
      pricingEstimate: clearPricing
          ? null
          : (pricingEstimate ?? this.pricingEstimate),
      pricingFailureKind: clearPricing
          ? null
          : (pricingFailureKind ?? this.pricingFailureKind),
      pricingFailureMessage: clearPricing
          ? null
          : (pricingFailureMessage ?? this.pricingFailureMessage),
      passengerOfferMinor: clearPassengerOffer
          ? null
          : (passengerOfferMinor ?? this.passengerOfferMinor),
      passengerOfferDraftText: clearPassengerOfferDraft
          ? ''
          : (passengerOfferDraftText ?? this.passengerOfferDraftText),
      passengerOfferError: clearPassengerOfferError
          ? null
          : (passengerOfferError ?? this.passengerOfferError),
      parcel: parcel ?? this.parcel,
      cargo: cargo ?? this.cargo,
      courierVehicle: courierVehicle ?? this.courierVehicle,
      stops: stops ?? this.stops,
      shoppingBudgetText: shoppingBudgetText ?? this.shoppingBudgetText,
      attestationAccepted: attestationAccepted ?? this.attestationAccepted,
      maxStops: maxStops ?? this.maxStops,
      maxShoppingBudgetMinor:
          maxShoppingBudgetMinor ?? this.maxShoppingBudgetMinor,
      deliveryConfigLoaded: deliveryConfigLoaded ?? this.deliveryConfigLoaded,
    );
  }
}

/// Compose → confirm coords → estimate → review → create (when capabilities allow).
/// Never invents pricing, distance, or snapshot IDs.
class RideRequestViewModel extends AutoDisposeNotifier<RideRequestUiState> {
  late final CreateRideUseCase _createRide;
  late final FailureMapper _failures;
  late final RideRequestCapabilities _pricingCapabilities;
  late final DeviceLocationPort _deviceLocation;
  late final PlaceSearchPort _placeSearch;
  late final PricingEstimatePort _pricing;
  late final PassengerPlacesViewModel _places;
  late final RideComposeDraftStore _draftStore;

  /// True once the restore attempt finished (draft applied or skipped) —
  /// persists scheduled before this would overwrite an unread draft.
  bool _draftRestoreDone = false;
  Timer? _draftWriteTimer;

  /// Fresh uid read — never cached, so a mid-session account switch can
  /// never write one account's draft under another's key.
  String? get _draftUid => ref.read(sessionUserProfileProvider)?.uid;

  String? _createOperationKey;
  String _pickupSessionToken = const Uuid().v4();
  String _destinationSessionToken = const Uuid().v4();
  int _pickupSearchGen = 0;
  int _destinationSearchGen = 0;
  int _pickupResolveGen = 0;
  int _destinationResolveGen = 0;
  int _pricingGen = 0;

  /// serviceType used for the last successful estimate — the API response does
  /// not echo it, so we track it to keep the stale-estimate guard honest.
  String _estimateServiceType = 'ride';

  /// Waypoint signature of the last estimate — changing stops must not
  /// silently reuse a two-leg price for a multi-leg itinerary.
  String _estimateStopsSignature = '';
  Timer? _pickupDebounce;
  Timer? _destinationDebounce;

  static const _debounce = Duration(milliseconds: 350);

  @override
  RideRequestUiState build() {
    _createRide = ref.read(createRideUseCaseProvider);
    _failures = ref.read(failureMapperProvider);
    _pricingCapabilities = ref.read(rideRequestCapabilitiesProvider);
    _deviceLocation = ref.read(deviceLocationPortProvider);
    _placeSearch = ref.read(placeSearchPortProvider);
    _pricing = ref.read(pricingEstimatePortProvider);
    _places = ref.read(passengerPlacesProvider.notifier);
    _draftStore = ref.read(rideComposeDraftStoreProvider);
    ref.onDispose(() {
      _pickupDebounce?.cancel();
      _destinationDebounce?.cancel();
      _draftWriteTimer?.cancel();
    });
    // COMPOSE-DRAFT: restore an in-progress request after process death /
    // navigation. Fire-and-forget; applies only while compose is pristine.
    unawaited(_restoreComposeDraft());
    return const RideRequestUiState();
  }

  /// Restore a persisted compose draft — only into a pristine compose state
  /// (any passenger input since build wins over the draft; deep-link seeds
  /// applied first also win). Stale/corrupt drafts are discarded, never
  /// partially applied.
  Future<void> _restoreComposeDraft() async {
    final uid = ref.read(sessionUserProfileProvider)?.uid;
    if (uid == null) {
      _draftRestoreDone = true;
      return;
    }
    RideComposeDraft? draft;
    try {
      draft = await _draftStore.loadDraft(uid: uid);
    } catch (_) {
      draft = null;
    }
    if (draft == null) {
      _draftRestoreDone = true;
      return;
    }
    if (draft.isStaleAt(DateTime.now())) {
      _draftRestoreDone = true;
      unawaited(_clearDraft());
      return;
    }
    _draftRestoreDone = true;

    final s = state;
    final pristine =
        s.phase == RideRequestPhase.compose &&
        s.pickupText.isEmpty &&
        s.destinationText.isEmpty &&
        s.proposedPickup == null &&
        s.proposedDestination == null &&
        s.confirmedPickup == null &&
        s.confirmedDestination == null;
    if (!pristine) return;

    // Nothing in flight may overwrite the restored endpoints.
    _pickupSearchGen++;
    _pickupResolveGen++;
    _destinationSearchGen++;
    _destinationResolveGen++;
    _invalidatePricing();

    final pickup = draft.pickup?.toLocation();
    final destination = draft.destination?.toLocation();
    if (pickup != null && !pickup.hasValidCoordinates) return;
    if (destination != null && !destination.hasValidCoordinates) return;

    // Build on post-invalidation state — never resurrect cleared pricing.
    RideRequestUiState next = state.copyWith(
      pickupText: draft.pickupText.isNotEmpty
          ? draft.pickupText
          : (pickup?.displayLabel ?? ''),
      destinationText: draft.destinationText.isNotEmpty
          ? draft.destinationText
          : (destination?.displayLabel ?? ''),
      passengerOfferDraftText: draft.passengerOfferDraftText,
      clearBlock: true,
      clearError: true,
    );

    // Category from the draft only when nothing else set it (a route
    // deep-link seed that already landed wins). Move vehicle classes are
    // only valid inside a move entry — LogisticsRequestView seeds
    // serviceType='move' — so a cargo draft can never leak a cargo
    // category into a plain ride request.
    final draftCategoryOk = next.isMove
        ? anyCategoryById(draft.categoryId) != null
        : rideCategoryById(draft.categoryId) != null;
    // 'easy' is the untouched ride default; in move mode an entry that only
    // seeded serviceType='move' sits on the first move class with no vehicle
    // option selected — both count as "nothing else set the category".
    final untouchedCategory = s.categoryId == 'easy' ||
        (next.isMove && s.moveVehicleOptionId == null);
    if (untouchedCategory && draftCategoryOk) {
      next = next.copyWith(categoryId: draft.categoryId);
    }
    // Service type is never restored from a draft: every entry point seeds
    // its own service (ride/courier/intercity/buy_deliver via the route,
    // 'move' via LogisticsRequestView). Restoring it here would let a stale
    // logistics draft flip a normal ride request into the cargo composer.

    // Ora Move — restore the manifest, the hub vehicle-option chip and the
    // chosen/pricing city. The restored city is authoritative: it was
    // either user-picked or server-persisted, so it is NOT re-inferred
    // from the (possibly cityless) addresses below.
    var cityRestored = false;
    if (next.isMove && draft.cargo != null) {
      next = next.copyWith(cargo: draft.cargo);
    }
    if (next.isMove &&
        s.moveVehicleOptionId == null &&
        draft.moveVehicleOptionId != null &&
        draft.moveVehicleOptionId!.isNotEmpty) {
      final optionId = draft.moveVehicleOptionId!;
      // Keep categoryId consistent with the restored option — granular
      // group ids ARE the backend category now; legacy move_* ids pass
      // through. Mirrors selectMoveOption's option→category resolution.
      final mapped = moveCategoryIdForOption(optionId);
      next = mapped != null
          ? next.copyWith(categoryId: mapped, moveVehicleOptionId: optionId)
          : next.copyWith(moveVehicleOptionId: optionId);
    }
    final restoredCity = draft.citySlug != null
        ? normalizePassengerCitySlug(draft.citySlug)
        : null;
    if (restoredCity != null) {
      next = next.copyWith(citySlug: restoredCity);
      cityRestored = true;
    }

    if (pickup != null) {
      final confirmed = draft.pickup!.confirmed;
      final unnamed = pickup.address?.trim().isEmpty ?? true;
      next = next.copyWith(
        proposedPickup: confirmed ? null : pickup,
        confirmedPickup: confirmed ? pickup : null,
        clearProposedPickup: confirmed,
        clearConfirmedPickup: !confirmed,
        pickupNameUnresolved: !confirmed && unnamed,
      );
    }
    if (destination != null) {
      final confirmed = draft.destination!.confirmed;
      final unnamed = destination.address?.trim().isEmpty ?? true;
      next = next.copyWith(
        proposedDestination: confirmed ? null : destination,
        confirmedDestination: confirmed ? destination : null,
        clearProposedDestination: confirmed,
        clearConfirmedDestination: !confirmed,
        destinationNameUnresolved: !confirmed && unnamed,
      );
    }

    state = next;
    _syncBuyDeliverPickup();
    if (!cityRestored) {
      _refreshCitySuggestion();
    }
    if (state.canAdvanceToReview) {
      unawaited(requestPricingEstimate());
    }
  }

  /// Debounced draft write — batches bursts of field edits into one
  /// SecureStorage write. No-op until the restore attempt has resolved, so
  /// an early empty state can never wipe an unread draft.
  void _scheduleDraftPersist() {
    if (!_draftRestoreDone) return;
    if (_draftUid == null) return;
    _draftWriteTimer?.cancel();
    _draftWriteTimer = Timer(const Duration(milliseconds: 600), () {
      unawaited(_persistDraft());
    });
  }

  /// Snapshot the compose payload to durable storage. An emptied compose
  /// clears the stored draft instead of persisting nothing-of-value.
  Future<void> _persistDraft() async {
    final uid = _draftUid;
    if (uid == null) return;
    final s = state;

    final hasContent =
        s.pickupText.trim().isNotEmpty ||
        s.destinationText.trim().isNotEmpty ||
        s.proposedPickup != null ||
        s.confirmedPickup != null ||
        s.proposedDestination != null ||
        s.confirmedDestination != null ||
        s.passengerOfferDraftText.isNotEmpty ||
        s.cargo.hasUserContent;
    if (!hasContent || s.phase == RideRequestPhase.created) {
      await _clearDraft();
      return;
    }

    RideComposeDraftPoint? pointFor(
      ResolvedPassengerLocation? proposed,
      ResolvedPassengerLocation? confirmed,
    ) {
      // At most one is non-null — a new proposal clears the confirmation.
      final loc = proposed ?? confirmed;
      if (loc == null || !loc.hasValidCoordinates) return null;
      return RideComposeDraftPoint(
        lat: loc.lat,
        lng: loc.lng,
        source: loc.source,
        confirmed: confirmed != null && proposed == null,
        address: loc.address,
        placeId: loc.placeId,
        displayName: loc.displayName,
      );
    }

    final draft = RideComposeDraft(
      savedAtMillis: DateTime.now().toUtc().millisecondsSinceEpoch,
      categoryId: s.categoryId,
      serviceType: s.serviceType,
      pickup: pointFor(s.proposedPickup, s.confirmedPickup),
      destination: pointFor(s.proposedDestination, s.confirmedDestination),
      pickupText: s.pickupText,
      destinationText: s.destinationText,
      passengerOfferDraftText: s.passengerOfferDraftText,
      citySlug: s.citySlug,
      moveVehicleOptionId: s.moveVehicleOptionId,
      cargo: s.isMove ? s.cargo : null,
    );
    try {
      await _draftStore.writeDraft(uid: uid, draft: draft);
    } catch (_) {
      // Draft loss is acceptable; a failed write must never surface.
    }
  }

  Future<void> _clearDraft() async {
    _draftWriteTimer?.cancel();
    final uid = _draftUid;
    if (uid == null) return;
    try {
      await _draftStore.clearDraft(uid: uid);
    } catch (_) {}
  }

  bool get _usesInjectedPricing => _pricingCapabilities.hasPricing;

  /// Effective create capabilities: injected test pricing OR live estimate.
  RideRequestCapabilities get capabilities {
    final pickup = state.confirmedPickup?.toLatLngPoint();
    final destination = state.confirmedDestination?.toLatLngPoint();
    if (_usesInjectedPricing) {
      return _pricingCapabilities.withResolvedLocations(
        pickup: pickup,
        destination: destination,
      );
    }
    if (!state.hasUsablePricing) {
      return RideRequestCapabilities(
        resolvedPickup: pickup,
        resolvedDestination: destination,
      );
    }
    final estimate = state.pricingEstimate!;
    return RideRequestCapabilities(
      pricingSnapshotId: estimate.pricingSnapshotId,
      passengerOfferMinor:
          state.passengerOfferMinor ?? estimate.recommendedFareMinor,
      resolvedPickup: pickup,
      resolvedDestination: destination,
    );
  }

  void seedCategory(String? categoryId) {
    if (categoryId == null || categoryId.isEmpty) return;
    // Ora Move — a Logistics-hub vehicle group id (e.g. `vans`, `bikes`)
    // deep-links the matching merged option; the group id IS the backend
    // category, so it seeds categoryId directly for pricing/submit.
    final groupCategory = state.isMove ? moveCategoryIdForOption(categoryId) : null;
    if (groupCategory != null) {
      state = state.copyWith(
        categoryId: groupCategory,
        moveVehicleOptionId: categoryId,
      );
      return;
    }
    // Validate against the service-appropriate option set (mirrors
    // selectCategory): a move_* class deep-linked without service=move must
    // not stick on a ride/courier request.
    final valid = state.isMove
        ? anyCategoryById(categoryId) != null
        : rideCategoryById(categoryId) != null;
    if (!valid) return;
    state = state.copyWith(
      categoryId: categoryId,
      moveVehicleOptionId: state.isMove ? categoryId : null,
    );
  }

  /// Route-deep-link seed (e.g. `?service=intercity` from the home tile).
  /// `?service=women_only` keeps serviceType 'ride' and flags womenOnly —
  /// the backend contract is `serviceType: 'ride'` + `womenOnly: true`.
  void seedServiceType(String? serviceType) {
    if (serviceType == null) return;
    final normalized = serviceType.trim().toLowerCase();
    if (!kRideRequestSeedableServiceTypes.contains(normalized)) return;
    if (normalized == 'women_only') {
      var next = state.copyWith(
        serviceType: 'ride',
        womenOnly: true,
        clearMoveVehicleOption: true,
      );
      // Women-Only offers car classes only — Trio (rickshaw) is excluded.
      if (next.categoryId == 'trio') {
        next = next.copyWith(categoryId: 'easy');
      }
      state = next;
      return;
    }
    if (normalized == state.serviceType) return;
    var next = state.copyWith(
      serviceType: normalized,
      clearMoveVehicleOption: true,
    );
    if (normalized == 'move' && moveCategoryById(next.categoryId) == null) {
      next = next.copyWith(categoryId: kMoveCategoryOptions.first.id);
    }
    state = next;
  }

  void selectServiceType(String serviceType) {
    // Ora Move — service integrity: a cargo booking can only exit move mode
    // via navigation (back/deep-link), never via the passenger service
    // chips. 'move' is not in kRideRequestServiceTypes so it can't be
    // re-selected either — leaving move here would orphan the cargo draft
    // and silently book a passenger service instead.
    if (state.serviceType == 'move') return;
    // Women-Only is intracity-only — the other service chips are hidden in
    // this mode, so a stray call must never convert the booking into a
    // different service or drop the flag.
    if (state.isWomenOnly) return;
    final normalized = serviceType.trim().toLowerCase();
    if (!kRideRequestServiceTypes.contains(normalized)) return;
    if (normalized == state.serviceType) return;
    // Bike (zip) and rickshaw (trio) are intracity-only — the Intercity
    // chip is hidden for them and a stray call must not enable it.
    if (normalized == 'intercity' &&
        kIntracityOnlyRideCategoryIds.contains(state.categoryId)) {
      return;
    }
    _invalidatePricing();
    var next = state.copyWith(
      serviceType: normalized,
      // Women-Only is a seeded mode, not a service chip — switching the
      // service chip always leaves women-only mode.
      womenOnly: false,
      clearBlock: true,
      clearError: true,
    );
    // Ora Move — the category slot carries a cargo vehicle class; switching
    // services swaps between the move and passenger option sets.
    if (normalized == 'move' && moveCategoryById(next.categoryId) == null) {
      next = next.copyWith(categoryId: kMoveCategoryOptions.first.id);
    } else if (normalized != 'move' &&
        moveCategoryById(next.categoryId) != null) {
      next = next.copyWith(
        categoryId: 'easy',
        clearMoveVehicleOption: true,
      );
    }
    state = next;
    if (normalized == 'courier' || normalized == 'buy_deliver') {
      unawaited(ensureDeliveryConfig());
    }
    _syncBuyDeliverPickup();
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  /// Ora Courier — a single courier pricing category per city; the parcel
  /// size drives the negotiated offer, not a vehicle-class selector.
  /// Buy & Deliver prices on the same delivery category.
  String get _effectiveCategoryId =>
      state.isDelivery ? 'courier' : state.categoryId;

  /// Ora Courier — sender picks which vehicle class should carry the
  /// parcel (bike | car | rickshaw). Dispatch + offer gates enforce it.
  void selectCourierVehicle(String vehicle) {
    final normalized = vehicle.trim().toLowerCase();
    if (!kCourierVehicleOptions.contains(normalized)) return;
    if (normalized == state.courierVehicle) return;
    state = state.copyWith(courierVehicle: normalized);
  }

  /// Ora Courier — parcel form edits; validity is enforced at submit.
  void updateParcel(ParcelDraft parcel) {
    if (!state.isCourier) return;
    state = state.copyWith(parcel: parcel, clearBlock: true, clearError: true);
  }

  /// Ora Move — cargo form edits; validity is enforced at submit.
  void updateCargo(CargoDraft cargo) {
    if (!state.isMove) return;
    state = state.copyWith(cargo: cargo, clearBlock: true, clearError: true);
    _scheduleDraftPersist();
  }

  /// Ora Move — shipment scope chips (intracity / intercity). Switching back
  /// to intracity clears the destination city; switching to intercity
  /// re-anchors the inferred pricing city to the pickup.
  void selectShipmentType(String shipmentType) {
    if (!state.isMove) return;
    final normalized = shipmentType.trim().toLowerCase();
    if (!kCargoShipmentTypes.contains(normalized)) return;
    if (normalized == state.cargo.shipmentType) return;
    // Bikes, three-wheelers and loader rickshaws ship intracity only —
    // the Intercity chip is hidden for them.
    if (normalized == 'intercity' &&
        kIntracityOnlyMoveCategoryIds.contains(state.categoryId)) {
      return;
    }
    state = state.copyWith(
      cargo: state.cargo.copyWith(
        shipmentType: normalized,
        clearDestinationCity: normalized != 'intercity',
      ),
      clearBlock: true,
      clearError: true,
    );
    _refreshCitySuggestion();
    _scheduleDraftPersist();
  }

  // ── Ora Courier v2 — stop drafts + shopping ──────────────────────────

  final String _stopSessionToken = const Uuid().v4();

  /// Places autocomplete for the stop-editor sheet — the sheet keeps its own
  /// suggestion list, so this bypasses the pickup/destination field wiring.
  Future<List<PlaceSuggestion>> searchStopPlaces(String query) {
    return _placeSearch.autocomplete(
      query: query,
      sessionToken: _stopSessionToken,
    );
  }

  /// Resolve a stop-editor suggestion to authoritative coordinates.
  Future<ResolvedPassengerLocation> resolveStopPlace(PlaceSuggestion s) {
    return _placeSearch.resolvePlace(
      placeId: s.placeId,
      sessionToken: _stopSessionToken,
    );
  }

  void addStopDraft(DeliveryStopDraft draft) {
    if (!state.isDelivery || !state.canAddStop) return;
    _invalidatePricing();
    state = state.copyWith(
      stops: [...state.stops, draft],
      clearBlock: true,
      clearError: true,
    );
    _syncBuyDeliverPickup();
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  void updateStopDraft(int index, DeliveryStopDraft draft) {
    if (!state.isDelivery || index < 0 || index >= state.stops.length) {
      return;
    }
    _invalidatePricing();
    final next = [...state.stops];
    next[index] = draft;
    state = state.copyWith(stops: next, clearBlock: true, clearError: true);
    _syncBuyDeliverPickup();
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  void removeStopDraft(int index) {
    if (index < 0 || index >= state.stops.length) return;
    _invalidatePricing();
    final next = [...state.stops]..removeAt(index);
    state = state.copyWith(stops: next, clearBlock: true, clearError: true);
    _syncBuyDeliverPickup();
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  /// buy_deliver — the ride origin is the FIRST shop's location; there is no
  /// separate pickup field. Derives (or clears) confirmedPickup + pickupText
  /// whenever shops change so estimate/create/map stay consistent with the
  /// backend contract (stops[0] must equal pickup).
  void _syncBuyDeliverPickup() {
    if (!state.isBuyDeliver) return;
    DeliveryStopDraft? first;
    for (final s in state.stops) {
      if (s.type == 'SHOP' && s.hasLocation) {
        first = s;
        break;
      }
    }
    if (first == null) {
      if (state.confirmedPickup != null || state.pickupText.isNotEmpty) {
        state = state.copyWith(clearConfirmedPickup: true, pickupText: '');
      }
      return;
    }
    final shop = first;
    state = state.copyWith(
      confirmedPickup: ResolvedPassengerLocation(
        lat: shop.lat!,
        lng: shop.lng!,
        source: PassengerLocationSource.place,
        address: shop.locationText.isNotEmpty ? shop.locationText : null,
        displayName: shop.label.isNotEmpty ? shop.label : null,
      ),
      pickupText: shop.locationText.isNotEmpty
          ? shop.locationText
          : (shop.label.isNotEmpty ? shop.label : 'Shop'),
    );
  }

  void setShoppingBudgetText(String value) {
    if (!state.isBuyDeliver) return;
    state = state.copyWith(
      shoppingBudgetText: value,
      clearBlock: true,
      clearError: true,
    );
    _scheduleDraftPersist();
  }

  void setAttestationAccepted(bool value) {
    if (!state.isBuyDeliver) return;
    state = state.copyWith(
      attestationAccepted: value,
      clearBlock: true,
      clearError: true,
    );
    _scheduleDraftPersist();
  }

  /// Ordered waypoints for estimate/create: pickup + intermediates +
  /// destination. Returns null until both endpoints are confirmed.
  /// buy_deliver: the FIRST shop IS the origin — no separate pickup waypoint.
  List<DeliveryStopDraft>? _fullItinerary() {
    final destination = state.confirmedDestination;
    if (state.isBuyDeliver) {
      if (destination == null || state.stops.isEmpty) return null;
      return [
        ...state.stops,
        DeliveryStopDraft(
          type: 'DROPOFF',
          locationText: destination.address ?? state.destinationText,
          lat: destination.lat,
          lng: destination.lng,
          label: 'Destination',
        ),
      ];
    }
    final pickup = state.confirmedPickup;
    if (pickup == null || destination == null) return null;
    return [
      DeliveryStopDraft(
        type: 'PICKUP',
        locationText: pickup.address ?? state.pickupText,
        lat: pickup.lat,
        lng: pickup.lng,
        label: 'Pickup',
      ),
      ...state.stops,
      DeliveryStopDraft(
        type: 'DROPOFF',
        locationText: destination.address ?? state.destinationText,
        lat: destination.lat,
        lng: destination.lng,
        label: 'Destination',
      ),
    ];
  }

  /// Server-driven delivery limits (maxStops, shopping cap, flags) — safe to
  /// call on entry for delivery service types; silent on failure since the
  /// backend enforces authoritative values anyway.
  Future<void> ensureDeliveryConfig() async {
    if (state.deliveryConfigLoaded) return;
    try {
      final cfg = await ref.read(rideRepositoryProvider).getDeliveryConfig();
      state = state.copyWith(
        maxStops: (cfg['maxStops'] as num?)?.toInt() ?? state.maxStops,
        maxShoppingBudgetMinor:
            (cfg['maxShoppingBudgetMinor'] as num?)?.toInt() ??
            state.maxShoppingBudgetMinor,
        deliveryConfigLoaded: true,
      );
    } catch (_) {
      // Defaults stay; the server remains the enforcement point.
    }
  }

  void setCitySlug(String slug) {
    final normalized = normalizePassengerCitySlug(slug);
    if (normalized == null) return;
    _invalidatePricing();
    state = state.copyWith(
      citySlug: normalized,
      clearBlock: true,
      clearError: true,
    );
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  void setPickupText(String value) {
    _pickupDebounce?.cancel();
    _pickupSearchGen++;
    _pickupResolveGen++;
    _invalidatePricing();
    state = state.copyWith(
      pickupText: value,
      clearBlock: true,
      clearError: true,
      clearProposedPickup: true,
      clearPickupNameUnresolved: true,
      clearConfirmedPickup: true,
      clearPickupSuggestions: true,
      clearPickupLookupError: true,
      pickupBusy: false,
      clearCitySlug: true,
    );
    _scheduleDraftPersist();
    final trimmed = value.trim();
    if (trimmed.length < 2) return;
    final gen = _pickupSearchGen;
    _pickupDebounce = Timer(_debounce, () {
      unawaited(_runAutocomplete(LocationField.pickup, trimmed, gen));
    });
  }

  void setDestinationText(String value) {
    _destinationDebounce?.cancel();
    _destinationSearchGen++;
    _destinationResolveGen++;
    _invalidatePricing();
    state = state.copyWith(
      destinationText: value,
      clearBlock: true,
      clearError: true,
      clearProposedDestination: true,
      clearConfirmedDestination: true,
      clearDestinationSuggestions: true,
      clearDestinationLookupError: true,
      destinationBusy: false,
      clearCitySlug: true,
    );
    _scheduleDraftPersist();
    final trimmed = value.trim();
    if (trimmed.length < 2) return;
    final gen = _destinationSearchGen;
    _destinationDebounce = Timer(_debounce, () {
      unawaited(_runAutocomplete(LocationField.destination, trimmed, gen));
    });
  }

  Future<void> _runAutocomplete(
    LocationField field,
    String query,
    int generation,
  ) async {
    final isPickup = field == LocationField.pickup;
    if (isPickup) {
      state = state.copyWith(pickupBusy: true, clearPickupLookupError: true);
    } else {
      state = state.copyWith(
        destinationBusy: true,
        clearDestinationLookupError: true,
      );
    }

    try {
      final suggestions = await _placeSearch.autocomplete(
        query: query,
        sessionToken: isPickup ? _pickupSessionToken : _destinationSessionToken,
      );
      if (!_isSearchCurrent(field, generation)) return;
      if (isPickup) {
        state = state.copyWith(
          pickupSuggestions: suggestions,
          pickupBusy: false,
          clearPickupLookupError: true,
        );
      } else {
        state = state.copyWith(
          destinationSuggestions: suggestions,
          destinationBusy: false,
          clearDestinationLookupError: true,
        );
      }
    } catch (error) {
      if (!_isSearchCurrent(field, generation)) return;
      final message = _mapLookupError(error);
      if (isPickup) {
        state = state.copyWith(
          pickupBusy: false,
          pickupSuggestions: const [],
          pickupLookupError: message,
        );
      } else {
        state = state.copyWith(
          destinationBusy: false,
          destinationSuggestions: const [],
          destinationLookupError: message,
        );
      }
    }
  }

  bool _isSearchCurrent(LocationField field, int generation) {
    return field == LocationField.pickup
        ? generation == _pickupSearchGen
        : generation == _destinationSearchGen;
  }

  bool _isResolveCurrent(LocationField field, int generation) {
    return field == LocationField.pickup
        ? generation == _pickupResolveGen
        : generation == _destinationResolveGen;
  }

  Future<void> selectPlaceSuggestion({
    required LocationField field,
    required PlaceSuggestion suggestion,
  }) async {
    final isPickup = field == LocationField.pickup;
    final generation = isPickup
        ? ++_pickupResolveGen
        : ++_destinationResolveGen;
    // Selecting a suggestion supersedes in-flight autocomplete.
    if (isPickup) {
      _pickupDebounce?.cancel();
      _pickupSearchGen++;
      _invalidatePricing();
      state = state.copyWith(
        pickupText: suggestion.displayText,
        pickupBusy: true,
        clearPickupSuggestions: true,
        clearProposedPickup: true,
        clearPickupNameUnresolved: true,
        clearConfirmedPickup: true,
        clearPickupLookupError: true,
        clearPinAdjustTarget: true,
        clearBlock: true,
        clearError: true,
      );
    } else {
      _destinationDebounce?.cancel();
      _destinationSearchGen++;
      _invalidatePricing();
      state = state.copyWith(
        destinationText: suggestion.displayText,
        destinationBusy: true,
        clearDestinationSuggestions: true,
        clearProposedDestination: true,
        clearDestinationNameUnresolved: true,
        clearConfirmedDestination: true,
        clearDestinationLookupError: true,
        clearPinAdjustTarget: true,
        clearBlock: true,
        clearError: true,
      );
    }

    try {
      final resolved = await _placeSearch.resolvePlace(
        placeId: suggestion.placeId,
        sessionToken: isPickup ? _pickupSessionToken : _destinationSessionToken,
      );
      if (!_isResolveCurrent(field, generation)) return;

      // New session after a successful details call (Places billing practice).
      if (isPickup) {
        _pickupSessionToken = const Uuid().v4();
        state = state.copyWith(
          proposedPickup: resolved,
          pickupText: resolved.displayLabel,
          pickupBusy: false,
          clearPickupSuggestions: true,
          clearPickupLookupError: true,
        );
      } else {
        _destinationSessionToken = const Uuid().v4();
        state = state.copyWith(
          proposedDestination: resolved,
          destinationText: resolved.displayLabel,
          destinationBusy: false,
          clearDestinationSuggestions: true,
          clearDestinationLookupError: true,
        );
      }
    } catch (error) {
      if (!_isResolveCurrent(field, generation)) return;
      final message = _mapLookupError(error);
      if (isPickup) {
        state = state.copyWith(
          pickupBusy: false,
          pickupLookupError: message,
          clearProposedPickup: true,
          clearPickupNameUnresolved: true,
        );
      } else {
        state = state.copyWith(
          destinationBusy: false,
          destinationLookupError: message,
          clearProposedDestination: true,
        );
      }
    }
    _scheduleDraftPersist();
  }

  Future<void> useCurrentLocationForPickup() async {
    final generation = ++_pickupResolveGen;
    _pickupDebounce?.cancel();
    _pickupSearchGen++;
    _invalidatePricing();
    state = state.copyWith(
      pickupBusy: true,
      pickupText: 'Finding location…',
      clearPickupSuggestions: true,
      clearProposedPickup: true,
      clearPickupNameUnresolved: true,
      clearConfirmedPickup: true,
      clearPickupLookupError: true,
      clearPinAdjustTarget: true,
      clearBlock: true,
      clearError: true,
      clearCitySlug: true,
    );

    try {
      final gps = await _deviceLocation.getCurrentLocation();
      if (!_isResolveCurrent(LocationField.pickup, generation)) return;

      // Keep GPS coords authoritative; resolve a human-readable place name.
      final resolved = await _resolvePointName(gps);
      if (!_isResolveCurrent(LocationField.pickup, generation)) return;

      state = state.copyWith(
        proposedPickup: resolved.loc,
        pickupText: resolved.loc.displayLabel,
        pickupBusy: false,
        pickupNameUnresolved: !resolved.named,
        clearPickupSuggestions: true,
        clearPickupLookupError: true,
      );
    } catch (error) {
      if (!_isResolveCurrent(LocationField.pickup, generation)) return;
      state = state.copyWith(
        pickupBusy: false,
        pickupLookupError: _mapLookupError(error),
        clearProposedPickup: true,
        clearPickupNameUnresolved: true,
      );
    }
    _scheduleDraftPersist();
  }

  /// Soft-fail reverse geocode: coords always preserved; never invent locality.
  /// [named] reports whether a real place label was resolved — false means the
  /// UI should surface a name-unresolved state with retry, not fake an address.
  /// [source] is the caller's acquisition source (gps / mapPin) — the resolved
  /// label never rewrites it.
  Future<({ResolvedPassengerLocation loc, bool named})> _resolvePointName(
    ResolvedPassengerLocation point, {
    PassengerLocationSource source = PassengerLocationSource.gps,
  }) async {
    try {
      final named = await _placeSearch.reverseGeocode(
        lat: point.lat,
        lng: point.lng,
      );
      final label = named.address?.trim();
      if (label != null &&
          label.isNotEmpty &&
          label.toLowerCase() != 'current location') {
        return (
          loc: ResolvedPassengerLocation(
            lat: point.lat,
            lng: point.lng,
            address: label,
            placeId: named.placeId,
            source: source,
            horizontalAccuracyMeters: point.horizontalAccuracyMeters,
          ),
          named: true,
        );
      }
    } catch (error) {
      // Soft-fail — keep coords, use graceful display fallback. Log the
      // failure kind for diagnosis (no payload, no key material).
      if (error is PlaceSearchException) {
        debugPrint(
          'reverseGeocode soft-fail: ${error.kind}'
          '${error.message != null ? ' — ${error.message}' : ''}',
        );
      } else {
        debugPrint('reverseGeocode soft-fail: ${error.runtimeType}');
      }
    }
    return (
      loc: ResolvedPassengerLocation(
        lat: point.lat,
        lng: point.lng,
        // No invented address — displayLabel renders 'Location selected'.
        address: null,
        source: source,
        horizontalAccuracyMeters: point.horizontalAccuracyMeters,
      ),
      named: false,
    );
  }

  /// Retry only the place-name lookup for an unresolved GPS/map-pin pickup
  /// proposal — reuses existing coordinates; never triggers a fresh GPS fix.
  Future<void> retryPickupNameLookup() async {
    final proposed = state.proposedPickup;
    if (proposed == null ||
        (proposed.source != PassengerLocationSource.gps &&
            proposed.source != PassengerLocationSource.mapPin) ||
        !proposed.hasValidCoordinates ||
        state.pickupBusy ||
        !state.pickupNameUnresolved) {
      return;
    }
    final generation = ++_pickupResolveGen;
    state = state.copyWith(pickupBusy: true, clearPickupLookupError: true);
    final resolved = await _resolvePointName(proposed, source: proposed.source);
    if (!_isResolveCurrent(LocationField.pickup, generation)) return;
    state = state.copyWith(
      proposedPickup: resolved.named ? resolved.loc : proposed,
      pickupText: resolved.named ? resolved.loc.displayLabel : state.pickupText,
      pickupBusy: false,
      pickupNameUnresolved: !resolved.named,
    );
    _scheduleDraftPersist();
  }

  /// Retry only the place-name lookup for an unresolved map-pin destination
  /// proposal — reuses the tapped coordinates verbatim.
  Future<void> retryDestinationNameLookup() async {
    final proposed = state.proposedDestination;
    if (proposed == null ||
        proposed.source != PassengerLocationSource.mapPin ||
        !proposed.hasValidCoordinates ||
        state.destinationBusy ||
        !state.destinationNameUnresolved) {
      return;
    }
    final generation = ++_destinationResolveGen;
    state = state.copyWith(
      destinationBusy: true,
      clearDestinationLookupError: true,
    );
    final resolved = await _resolvePointName(proposed, source: proposed.source);
    if (!_isResolveCurrent(LocationField.destination, generation)) return;
    state = state.copyWith(
      proposedDestination: resolved.named ? resolved.loc : proposed,
      destinationText: resolved.named
          ? resolved.loc.displayLabel
          : state.destinationText,
      destinationBusy: false,
      destinationNameUnresolved: !resolved.named,
    );
    _scheduleDraftPersist();
  }

  /// MAP-PIN-ADJUST: enter "set point on map" mode — the next map tap sets
  /// this endpoint's proposed coordinates. UI-only; no pricing/GPS effect.
  void startPinAdjust(LocationField field) {
    if (state.pinAdjustTarget == field) return;
    state = state.copyWith(pinAdjustTarget: field);
  }

  void cancelPinAdjust() {
    if (state.pinAdjustTarget == null) return;
    state = state.copyWith(clearPinAdjustTarget: true);
  }

  /// MAP-PIN-ADJUST: set the active [pinAdjustTarget] endpoint to a tapped
  /// map point. Tapped coordinates are authoritative; the name resolves
  /// best-effort via the same Places→device fallback as GPS (never invented;
  /// unresolved proposals keep the honest retry affordance).
  Future<void> setPinFromMapTap(double lat, double lng) async {
    final field = state.pinAdjustTarget;
    if (field == null ||
        !lat.isFinite ||
        !lng.isFinite ||
        lat.abs() > 90 ||
        lng.abs() > 180) {
      return;
    }
    final isPickup = field == LocationField.pickup;
    final generation = isPickup
        ? ++_pickupResolveGen
        : ++_destinationResolveGen;
    if (isPickup) {
      _pickupDebounce?.cancel();
      _pickupSearchGen++;
    } else {
      _destinationDebounce?.cancel();
      _destinationSearchGen++;
    }
    _invalidatePricing();
    state = isPickup
        ? state.copyWith(
            pickupBusy: true,
            clearPinAdjustTarget: true,
            clearProposedPickup: true,
            clearPickupNameUnresolved: true,
            clearConfirmedPickup: true,
            clearPickupLookupError: true,
            clearPickupSuggestions: true,
            clearBlock: true,
            clearError: true,
            clearCitySlug: true,
          )
        : state.copyWith(
            destinationBusy: true,
            clearPinAdjustTarget: true,
            clearProposedDestination: true,
            clearDestinationNameUnresolved: true,
            clearConfirmedDestination: true,
            clearDestinationLookupError: true,
            clearDestinationSuggestions: true,
            clearBlock: true,
            clearError: true,
          );

    final resolved = await _resolvePointName(
      ResolvedPassengerLocation(
        lat: lat,
        lng: lng,
        source: PassengerLocationSource.mapPin,
      ),
      source: PassengerLocationSource.mapPin,
    );
    if (!_isResolveCurrent(field, generation)) return;
    state = isPickup
        ? state.copyWith(
            proposedPickup: resolved.loc,
            pickupText: resolved.loc.displayLabel,
            pickupBusy: false,
            pickupNameUnresolved: !resolved.named,
          )
        : state.copyWith(
            proposedDestination: resolved.loc,
            destinationText: resolved.loc.displayLabel,
            destinationBusy: false,
            destinationNameUnresolved: !resolved.named,
          );
    _scheduleDraftPersist();
  }

  void confirmPickup() {
    final proposed = state.proposedPickup;
    if (proposed == null || !proposed.hasValidCoordinates) return;
    _invalidatePricing();
    state = state.copyWith(
      confirmedPickup: proposed,
      pickupText: proposed.displayLabel,
      clearProposedPickup: true,
      clearPickupNameUnresolved: true,
      clearPickupSuggestions: true,
      clearPickupLookupError: true,
      clearPinAdjustTarget: true,
      clearBlock: true,
      clearError: true,
    );
    _refreshCitySuggestion();
    _scheduleDraftPersist();
    if (state.canAdvanceToReview) {
      unawaited(requestPricingEstimate());
    }
  }

  /// RENEW-ORDER: seed the full draft from a prior move request — locations
  /// land CONFIRMED (they were authoritative coordinates on the original
  /// booking, still truthful for the re-order) and the cargo manifest is
  /// rebuilt verbatim. The customer reviews/edits before submitting; the
  /// renewal creates a brand-new request through the normal submit path.
  void seedMoveRenewal({
    required ResolvedPassengerLocation pickup,
    required ResolvedPassengerLocation destination,
    required CargoDraft cargo,
    String? categoryId,
    String? citySlug,
  }) {
    if (!state.isMove) return;
    if (!pickup.hasValidCoordinates || !destination.hasValidCoordinates) {
      return;
    }
    _invalidatePricing();
    state = state.copyWith(
      cargo: cargo,
      confirmedPickup: pickup,
      pickupText: pickup.displayLabel,
      confirmedDestination: destination,
      destinationText: destination.displayLabel,
      clearProposedPickup: true,
      clearProposedDestination: true,
      clearPickupSuggestions: true,
      clearDestinationSuggestions: true,
      clearBlock: true,
      clearError: true,
    );
    if (categoryId != null && moveCategoryById(categoryId) != null) {
      state = state.copyWith(
        categoryId: categoryId,
        moveVehicleOptionId: categoryId,
      );
    }
    // The persisted ride `city` is the authoritative pickup city — restore it
    // verbatim; only fall back to address inference when it is absent (old
    // rides predate city persistence).
    final normalizedCity = citySlug != null
        ? normalizePassengerCitySlug(citySlug)
        : null;
    if (normalizedCity != null) {
      state = state.copyWith(citySlug: normalizedCity);
    } else {
      _refreshCitySuggestion();
    }
    _scheduleDraftPersist();
    if (state.canAdvanceToReview) {
      unawaited(requestPricingEstimate());
    }
  }

  /// SAVED-PLACES: apply a saved place — zero network calls; coordinates
  /// were resolved when the place was saved. [displayName] carries the
  /// user-assigned name for UI only (never sent as the ride `address`).
  void applySavedPlace({
    required LocationField field,
    required SavedPlace place,
  }) {
    if (!place.hasValidCoordinates) return;
    _applyLocalLocation(
      field: field,
      resolved: ResolvedPassengerLocation(
        lat: place.lat,
        lng: place.lng,
        address: place.addressLabel,
        placeId: place.placeId,
        source: PassengerLocationSource.savedPlace,
        displayName: place.name,
      ),
      text: place.name,
    );
  }

  /// RECENTS: apply a recent destination — zero network calls.
  void applyRecentDestination(RecentDestination recent) {
    if (!recent.hasValidCoordinates) return;
    _applyLocalLocation(
      field: LocationField.destination,
      resolved: ResolvedPassengerLocation(
        lat: recent.lat,
        lng: recent.lng,
        address: recent.label,
        placeId: recent.placeId,
        source: PassengerLocationSource.recent,
      ),
      text: recent.displayLabel,
    );
  }

  /// Shared proposal path for locally-resolved points (saved/recent).
  /// Mirrors suggestion selection minus the Places details call — state
  /// transitions and generation guards stay identical.
  void _applyLocalLocation({
    required LocationField field,
    required ResolvedPassengerLocation resolved,
    required String text,
  }) {
    final isPickup = field == LocationField.pickup;
    if (isPickup) {
      _pickupDebounce?.cancel();
      _pickupSearchGen++;
      _pickupResolveGen++;
      _invalidatePricing();
      state = state.copyWith(
        pickupText: text,
        proposedPickup: resolved,
        pickupBusy: false,
        clearPickupSuggestions: true,
        clearPickupNameUnresolved: true,
        clearConfirmedPickup: true,
        clearPickupLookupError: true,
        clearPinAdjustTarget: true,
        clearBlock: true,
        clearError: true,
      );
    } else {
      _destinationDebounce?.cancel();
      _destinationSearchGen++;
      _destinationResolveGen++;
      _invalidatePricing();
      state = state.copyWith(
        destinationText: text,
        proposedDestination: resolved,
        destinationBusy: false,
        clearDestinationSuggestions: true,
        clearDestinationNameUnresolved: true,
        clearConfirmedDestination: true,
        clearDestinationLookupError: true,
        clearPinAdjustTarget: true,
        clearBlock: true,
        clearError: true,
      );
    }
    _scheduleDraftPersist();
  }

  /// Persist the proposed-or-confirmed point for [field] as a saved place.
  /// Pass [id] 'home'/'work' for the reserved slots. Returns an error
  /// message on invalid input/storage failure, null on success.
  Future<String?> savePlaceForField({
    required LocationField field,
    required String name,
    String? id,
  }) {
    final isPickup = field == LocationField.pickup;
    final loc = isPickup
        ? (state.proposedPickup ?? state.confirmedPickup)
        : (state.proposedDestination ?? state.confirmedDestination);
    if (loc == null || !loc.hasValidCoordinates) {
      return Future.value('Pick a location first.');
    }
    return _places.savePlace(
      name: name,
      lat: loc.lat,
      lng: loc.lng,
      addressLabel: loc.address,
      placeId: loc.placeId,
      id: id,
    );
  }

  void confirmDestination() {
    final proposed = state.proposedDestination;
    if (proposed == null || !proposed.hasValidCoordinates) return;
    _invalidatePricing();
    state = state.copyWith(
      confirmedDestination: proposed,
      destinationText: proposed.displayLabel,
      clearProposedDestination: true,
      clearDestinationNameUnresolved: true,
      clearDestinationSuggestions: true,
      clearDestinationLookupError: true,
      clearPinAdjustTarget: true,
      clearBlock: true,
      clearError: true,
    );
    // RECENTS: record only on explicit passenger confirmation — abandoned
    // searches and unconfirmed proposals are never recorded.
    unawaited(
      _places.recordRecentDestination(
        lat: proposed.lat,
        lng: proposed.lng,
        label: proposed.address,
        placeId: proposed.placeId,
      ),
    );
    _refreshCitySuggestion();
    _scheduleDraftPersist();
    if (state.canAdvanceToReview) {
      unawaited(requestPricingEstimate());
    }
  }

  /// CENTER-PIN PICKER: land the point resolved under the picker's fixed
  /// center pin CONFIRMED for [field] in one step — the picker already
  /// reverse-geocoded the address, so no further lookup runs. Only the
  /// given endpoint is touched; the other stays exactly as-is.
  void confirmPickedLocation({
    required LocationField field,
    required ResolvedPassengerLocation location,
  }) {
    if (!location.hasValidCoordinates) return;
    final isPickup = field == LocationField.pickup;
    _invalidatePricing();
    state = isPickup
        ? state.copyWith(
            confirmedPickup: location,
            pickupText: location.displayLabel,
            clearProposedPickup: true,
            clearPickupNameUnresolved: true,
            clearPickupSuggestions: true,
            clearPickupLookupError: true,
            clearPinAdjustTarget: true,
            clearBlock: true,
            clearError: true,
          )
        : state.copyWith(
            confirmedDestination: location,
            destinationText: location.displayLabel,
            clearProposedDestination: true,
            clearDestinationNameUnresolved: true,
            clearDestinationSuggestions: true,
            clearDestinationLookupError: true,
            clearPinAdjustTarget: true,
            clearBlock: true,
            clearError: true,
          );
    if (!isPickup) {
      // RECENTS: same rule as confirmDestination — record only on explicit
      // passenger confirmation.
      unawaited(
        _places.recordRecentDestination(
          lat: location.lat,
          lng: location.lng,
          label: location.address,
          placeId: location.placeId,
        ),
      );
    }
    _refreshCitySuggestion();
    _scheduleDraftPersist();
    if (state.canAdvanceToReview) {
      unawaited(requestPricingEstimate());
    }
  }

  void selectCategory(String categoryId) {
    // Women-Only — car classes only; Trio (rickshaw) is not offered.
    if (state.isWomenOnly && categoryId == 'trio') return;
    final valid = state.isMove
        ? moveCategoryById(categoryId) != null
        : rideCategoryById(categoryId) != null;
    if (!valid) return;
    if (categoryId == state.categoryId &&
        (!state.isMove || state.moveVehicleOptionId == categoryId)) {
      return;
    }
    _invalidatePricing();
    state = state.copyWith(
      categoryId: categoryId,
      moveVehicleOptionId: state.isMove ? categoryId : null,
      // Switching to an intracity-only class drops an intercity
      // selection — ride → city ride, move → intracity shipment.
      serviceType: !state.isMove &&
              state.serviceType == 'intercity' &&
              kIntracityOnlyRideCategoryIds.contains(categoryId)
          ? 'ride'
          : null,
      cargo: state.isMove &&
              state.cargo.shipmentType == 'intercity' &&
              kIntracityOnlyMoveCategoryIds.contains(categoryId)
          ? state.cargo.copyWith(
              shipmentType: 'intracity',
              clearDestinationCity: true,
            )
          : null,
      clearBlock: true,
      clearError: true,
    );
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  /// Ora Move — the merged Vehicle-type list mixes internal `move_*`
  /// categories and external catalogue vehicle groups. Both resolve to a
  /// backend class for pricing/submit; the option id is what stays
  /// selected on screen.
  void selectMoveOption(String optionId) {
    if (!state.isMove) return;
    final categoryId = moveCategoryIdForOption(optionId);
    if (categoryId == null) return;
    if (optionId == state.selectedMoveOptionId) return;
    _invalidatePricing();
    state = state.copyWith(
      categoryId: categoryId,
      moveVehicleOptionId: optionId,
      // Switching to an intracity-only vehicle group (bikes /
      // three-wheeler / loader) drops an intercity shipment selection.
      cargo: state.cargo.shipmentType == 'intercity' &&
              kIntracityOnlyMoveCategoryIds.contains(categoryId)
          ? state.cargo.copyWith(
              shipmentType: 'intracity',
              clearDestinationCity: true,
            )
          : null,
      clearBlock: true,
      clearError: true,
    );
    _scheduleDraftPersist();
    unawaited(requestPricingEstimate());
  }

  void goToCompose() {
    if (state.phase == RideRequestPhase.submitting) return;
    state = state.copyWith(
      phase: RideRequestPhase.compose,
      clearBlock: true,
      clearError: true,
    );
  }

  void goToReview() {
    if (!state.canAdvanceToReview) {
      state = state.copyWith(
        phase: RideRequestPhase.blocked,
        blockReason: RideRequestBlockReason.incomplete,
      );
      return;
    }
    state = state.copyWith(
      phase: RideRequestPhase.review,
      clearBlock: true,
      clearError: true,
    );
    unawaited(requestPricingEstimate());
  }

  void _refreshCitySuggestion() {
    // Intercity cargo — the pricing city anchors to the PICKUP city (the
    // shipment's origin); every other service keeps destination-first
    // inference. Never infer from the destination address here: for an
    // intercity shipment the destination IS a different city, so a fallback
    // guess can only produce an always-invalid same-city state.
    final suggested = (state.isMove && state.cargo.isIntercity)
        ? suggestCitySlugFromAddress(state.confirmedPickup?.address)
        : suggestCitySlugFromTrip(
            pickupAddress: state.confirmedPickup?.address,
            destinationAddress: state.confirmedDestination?.address,
          );
    if (suggested == null) return;
    if (state.citySlug == suggested) return;
    state = state.copyWith(citySlug: suggested);
  }

  void _invalidatePricing() {
    _pricingGen++;
    state = state.copyWith(
      clearPricing: true,
      clearPassengerOffer: true,
      passengerOfferDraftText: '',
      clearPassengerOfferError: true,
    );
  }

  /// Replace ONLY the pricing/offer surface — every other field (stops,
  /// shopping, name-unresolved flags, pin target, delivery config…) must
  /// survive an estimate refresh. copyWith prevents the silent field-loss
  /// a hand-rolled reconstruction caused (stops were wiped per estimate).
  RideRequestUiState _withPricingSurface({
    required PricingStatus pricingStatus,
    PricingEstimate? pricingEstimate,
    PricingFailureKind? pricingFailureKind,
    String? pricingFailureMessage,
    int? passengerOfferMinor,
    String? passengerOfferDraftText,
    String? passengerOfferError,
  }) {
    final cleared = state.copyWith(
      clearPricing: true,
      clearPassengerOffer: true,
      clearPassengerOfferDraft: true,
      clearPassengerOfferError: true,
    );
    return cleared.copyWith(
      pricingStatus: pricingStatus,
      pricingEstimate: pricingEstimate,
      pricingFailureKind: pricingFailureKind,
      pricingFailureMessage: pricingFailureMessage,
      passengerOfferMinor: passengerOfferMinor,
      passengerOfferDraftText: passengerOfferDraftText,
      passengerOfferError: passengerOfferError,
    );
  }

  /// Reconcile a prior offer against a **new** snapshot (never silent clamp).
  ///
  /// Keeps the previous offer only when it still lies within the new bounds;
  /// otherwise resets to [estimate.recommendedFareMinor].
  ({int offerMinor, String draft}) _reconcileOfferForEstimate(
    PricingEstimate estimate,
  ) {
    final previous = state.passengerOfferMinor;
    if (previous != null &&
        previous >= estimate.offerBoundMinMinor &&
        previous <= estimate.offerBoundMaxMinor) {
      return (offerMinor: previous, draft: offerRupeesFieldText(previous));
    }
    return (
      offerMinor: estimate.recommendedFareMinor,
      draft: offerRupeesFieldText(estimate.recommendedFareMinor),
    );
  }

  /// Passenger edited the offer field (whole PKR). Does not clamp out-of-range.
  void setPassengerOfferDraft(String text) {
    final estimate = state.pricingEstimate;
    if (!state.hasUsablePricing || estimate == null) return;

    final result = validatePassengerOfferRupees(
      text: text,
      offerBoundMinMinor: estimate.offerBoundMinMinor,
      offerBoundMaxMinor: estimate.offerBoundMaxMinor,
    );
    if (result.isValid) {
      state = state.copyWith(
        passengerOfferDraftText: text,
        passengerOfferMinor: result.amountMinor,
        clearPassengerOfferError: true,
        clearBlock: true,
      );
      _scheduleDraftPersist();
      return;
    }
    state = state.copyWith(
      passengerOfferDraftText: text,
      clearPassengerOffer: true,
      passengerOfferError: result.message,
      clearBlock: true,
    );
    _scheduleDraftPersist();
  }

  /// Calls POST /v1/pricing/estimate when both coords + city are ready.
  Future<void> requestPricingEstimate({bool force = false}) async {
    if (_usesInjectedPricing) return;
    if (!state.canAdvanceToReview) return;

    final city = state.citySlug;
    if (city == null || city.isEmpty) {
      state = _withPricingSurface(
        pricingStatus: PricingStatus.pricingUnavailable,
        pricingFailureKind: PricingFailureKind.validation,
        pricingFailureMessage:
            'Select your city so we can load pricing for this trip.',
      );
      return;
    }

    final pickup = state.confirmedPickup!;
    final destination = state.confirmedDestination!;

    final itinerary = state.isDelivery ? _fullItinerary() : null;
    final stopsSignature =
        itinerary?.map((s) => '${s.lat},${s.lng}').join('|') ?? '';
    if (!force &&
        state.hasUsablePricing &&
        state.pricingEstimate?.category == _effectiveCategoryId &&
        _estimateServiceType == state.serviceType &&
        _estimateStopsSignature == stopsSignature) {
      return;
    }

    final generation = ++_pricingGen;
    // Keep prior offer through loading so success can reconcile vs new bounds.
    state = _withPricingSurface(
      pricingStatus: PricingStatus.loading,
      passengerOfferMinor: state.passengerOfferMinor,
      passengerOfferDraftText: state.passengerOfferDraftText,
      passengerOfferError: state.passengerOfferError,
    );

    try {
      final estimate = await _pricing.estimate(
        PricingEstimateRequest(
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          pickupAddress: pickup.address,
          destinationLat: destination.lat,
          destinationLng: destination.lng,
          destinationAddress: destination.address,
          category: _effectiveCategoryId,
          city: city,
          serviceType: state.serviceType,
          stops: itinerary
              ?.where((s) => s.hasLocation)
              .map((s) => <String, double>{'lat': s.lat!, 'lng': s.lng!})
              .toList(),
        ),
      );
      if (generation != _pricingGen) return;
      _estimateServiceType = state.serviceType;
      _estimateStopsSignature = stopsSignature;
      // New snapshot: keep prior offer only if still in-bounds; else recommended.
      final reconciled = _reconcileOfferForEstimate(estimate);
      state = _withPricingSurface(
        pricingStatus: PricingStatus.success,
        pricingEstimate: estimate,
        passengerOfferMinor: reconciled.offerMinor,
        passengerOfferDraftText: reconciled.draft,
      );
    } on PricingClientException catch (error) {
      if (generation != _pricingGen) return;
      final status = switch (error.kind) {
        PricingFailureKind.routeUnavailable => PricingStatus.routeUnavailable,
        PricingFailureKind.pricingUnavailable =>
          PricingStatus.pricingUnavailable,
        PricingFailureKind.network => PricingStatus.error,
        PricingFailureKind.validation => PricingStatus.pricingUnavailable,
        PricingFailureKind.unknown => PricingStatus.error,
      };
      state = _withPricingSurface(
        pricingStatus: status,
        pricingFailureKind: error.kind,
        pricingFailureMessage:
            error.message ??
            'Pricing isn\'t available right now. Please try again later.',
      );
    } catch (_) {
      if (generation != _pricingGen) return;
      state = _withPricingSurface(
        pricingStatus: PricingStatus.error,
        pricingFailureKind: PricingFailureKind.unknown,
        pricingFailureMessage:
            'Pricing isn\'t available right now. Please try again later.',
      );
    }
  }

  Future<void> retryPricing() => requestPricingEstimate(force: true);

  bool get canSubmitRideRequest {
    if (!state.canAdvanceToReview) return false;
    if (state.citySlug == null || state.citySlug!.isEmpty) return false;
    if (state.pricingStatus == PricingStatus.loading) return false;
    if (!_usesInjectedPricing && !state.hasValidPassengerOffer) return false;
    if (!state.hasValidParcel) return false;
    if (!state.hasValidDeliveryItinerary) return false;
    if (!state.hasValidCargo) return false;
    return capabilities.canCreateRide;
  }

  RideRequestBlockReason? get submitBlockReason {
    if (!state.canAdvanceToReview) {
      return RideRequestBlockReason.incomplete;
    }
    if (state.citySlug == null || state.citySlug!.isEmpty) {
      return RideRequestBlockReason.pricingUnavailable;
    }
    if (state.pricingStatus == PricingStatus.loading) {
      return RideRequestBlockReason.pricingUnavailable;
    }
    if (!_usesInjectedPricing && !state.hasUsablePricing) {
      return RideRequestBlockReason.pricingUnavailable;
    }
    if (!_usesInjectedPricing && !state.hasValidPassengerOffer) {
      return RideRequestBlockReason.pricingUnavailable;
    }
    final caps = capabilities;
    if (!caps.hasPricing) {
      return RideRequestBlockReason.pricingUnavailable;
    }
    if (!caps.hasResolvedLocations) {
      return RideRequestBlockReason.locationUnavailable;
    }
    // Ora Courier — the parcel manifest is part of the booking contract.
    if (state.isCourier && !state.parcel.isValid) {
      return RideRequestBlockReason.parcelIncomplete;
    }
    if (state.isDelivery && !state.hasValidDeliveryItinerary) {
      return RideRequestBlockReason.parcelIncomplete;
    }
    // Ora Move — the cargo manifest is part of the booking contract.
    if (state.isMove && !state.hasValidCargo) {
      return RideRequestBlockReason.cargoIncomplete;
    }
    return null;
  }

  String messageFor(RideRequestBlockReason reason) {
    return switch (reason) {
      RideRequestBlockReason.incomplete =>
        'Confirm both a pickup and a destination to continue.',
      RideRequestBlockReason.pricingUnavailable =>
        state.passengerOfferError ??
            state.pricingDisplayError ??
            'Pricing isn\'t available right now. Please try again later.',
      RideRequestBlockReason.locationUnavailable =>
        'Location isn\'t available yet. Ora will not invent pickup or '
            'destination coordinates.',
      RideRequestBlockReason.parcelIncomplete =>
        state.parcel.firstError ?? 'Complete the parcel details to continue.',
      RideRequestBlockReason.cargoIncomplete =>
        _cargoBlockMessage ?? 'Complete the cargo details to continue.',
    };
  }

  /// Ora Move — most specific manifest failure for the blocked sheet.
  String? get _cargoBlockMessage {
    final cargo = state.cargo;
    if (cargo.isIntercity &&
        state.citySlug != null &&
        cargo.destinationCitySlug == state.citySlug) {
      return 'Pick a destination city different from the pickup city.';
    }
    return cargo.firstError;
  }

  String _mapLookupError(Object error) {
    if (error is DeviceLocationException) {
      return switch (error.kind) {
        DeviceLocationFailureKind.permissionDenied =>
          'Location permission is required to use current location.',
        DeviceLocationFailureKind.permissionDeniedForever =>
          'Location permission is permanently denied. Enable it in Settings.',
        DeviceLocationFailureKind.serviceDisabled =>
          'Turn on location services, then try again.',
        DeviceLocationFailureKind.timeout =>
          'Timed out waiting for GPS. Try again or search for a place.',
        DeviceLocationFailureKind.unavailable =>
          'We couldn\'t use that location. Pick another point.',
      };
    }
    if (error is PlaceSearchException) {
      return switch (error.kind) {
        PlaceSearchFailureKind.notConfigured =>
          'Location lookup isn\'t available right now. Try again.',
        PlaceSearchFailureKind.network || PlaceSearchFailureKind.unavailable =>
          'Location lookup isn\'t available right now. Try again.',
        PlaceSearchFailureKind.empty =>
          'No places found. Try a different search.',
        PlaceSearchFailureKind.invalid =>
          'We couldn\'t use that location. Pick another point.',
      };
    }
    return 'Location lookup isn\'t available right now. Try again.';
  }

  /// Attempts create only when pricing + confirmed coordinates + city exist.
  Future<void> submit() async {
    if (state.phase == RideRequestPhase.submitting) return;

    // Re-check expiry at submit time.
    if (!_usesInjectedPricing &&
        state.pricingEstimate != null &&
        state.pricingEstimate!.isExpiredAt(DateTime.now().toUtc())) {
      _invalidatePricing();
      state = state.copyWith(
        phase: RideRequestPhase.blocked,
        blockReason: RideRequestBlockReason.pricingUnavailable,
        pricingStatus: PricingStatus.pricingUnavailable,
        pricingFailureKind: PricingFailureKind.pricingUnavailable,
        pricingFailureMessage:
            'This price expired. Tap retry for a fresh estimate.',
      );
      unawaited(requestPricingEstimate(force: true));
      return;
    }

    // Re-validate draft against current snapshot before create.
    if (!_usesInjectedPricing && state.hasUsablePricing) {
      final estimate = state.pricingEstimate!;
      final result = validatePassengerOfferRupees(
        text: state.passengerOfferDraftText,
        offerBoundMinMinor: estimate.offerBoundMinMinor,
        offerBoundMaxMinor: estimate.offerBoundMaxMinor,
      );
      if (!result.isValid) {
        state = state.copyWith(
          clearPassengerOffer: true,
          passengerOfferDraftText: state.passengerOfferDraftText,
          passengerOfferError: result.message,
          phase: RideRequestPhase.blocked,
          blockReason: RideRequestBlockReason.pricingUnavailable,
          clearError: true,
        );
        return;
      }
      if (state.passengerOfferMinor != result.amountMinor) {
        state = state.copyWith(passengerOfferMinor: result.amountMinor);
      }
    }

    final block = submitBlockReason;
    if (block != null) {
      state = state.copyWith(
        phase: RideRequestPhase.blocked,
        blockReason: block,
        clearError: true,
      );
      return;
    }

    final caps = capabilities;
    final pickup = caps.resolvedPickup!;
    final destination = caps.resolvedDestination!;
    final snapshotId = caps.pricingSnapshotId!;
    // Prefer the validated draft amount over any stale capability fallback.
    final offerMinor =
        (!_usesInjectedPricing && state.passengerOfferMinor != null)
        ? state.passengerOfferMinor!
        : caps.passengerOfferMinor!;
    final city = state.citySlug!;

    _createOperationKey ??= 'ride:create:${const Uuid().v4()}';

    state = state.copyWith(
      phase: RideRequestPhase.submitting,
      clearBlock: true,
      clearError: true,
    );

    try {
      final ride = await _createRide(
        body: <String, Object?>{
          'pickup': <String, Object?>{
            'lat': pickup.lat,
            'lng': pickup.lng,
            if (pickup.address != null) 'address': pickup.address,
          },
          'destination': <String, Object?>{
            'lat': destination.lat,
            'lng': destination.lng,
            if (destination.address != null) 'address': destination.address,
          },
          'category': _effectiveCategoryId,
          'serviceType': state.serviceType,
          'city': city,
          'passengerOfferMinor': offerMinor,
          'pricingSnapshotId': snapshotId,
          'paymentMethod': state.paymentMethod,
          'passengerCount': 1,
          // Ora Courier — the parcel manifest is required for courier
          // bookings and forbidden on every other service type.
          if (state.isCourier) 'parcel': state.parcel.toApiMap(),
          // Ora Courier — sender-requested vehicle class (bike/car/rickshaw).
          if (state.isCourier) 'courierVehicle': state.courierVehicle,
          // Ora Move — the cargo manifest is required for move bookings and
          // forbidden on every other service type.
          if (state.isMove) 'cargo': state.cargo.toApiMap(),
          // Women-Only — restrict dispatch/offers to flagged women drivers.
          if (state.isWomenOnly) 'womenOnly': true,
          // Ora Courier v2 — ordered itinerary (pickup + intermediates +
          // destination). All new courier/B&D bookings are code-free v2.
          if (state.isDelivery && _fullItinerary() != null)
            'stops': _fullItinerary()!.map((s) => s.toApiMap()).toList(),
          // buy_deliver — booking-level shopping budget + attestation.
          if (state.isBuyDeliver)
            'shopping': <String, Object?>{
              'totalBudgetMinor': state.shoppingBudgetMinor,
              'attestationAccepted': state.attestationAccepted,
              'paymentArrangement': 'RIDER_CASH',
            },
        },
        operationKey: _createOperationKey!,
      );
      state = state.copyWith(
        phase: RideRequestPhase.created,
        createdRide: ride,
        clearError: true,
        clearBlock: true,
      );
      // The request is now a real ride — the compose draft's job is done.
      unawaited(_clearDraft());
    } catch (error, stack) {
      final failure = _failures.fromException(error, stack);
      final message = failure.userMessage;
      final expired =
          message.toLowerCase().contains('expir') ||
          message.toUpperCase().contains('PRICING_SNAPSHOT_EXPIRED');
      if (expired && !_usesInjectedPricing) {
        _invalidatePricing();
        state = state.copyWith(
          phase: RideRequestPhase.review,
          errorMessage: null,
          pricingStatus: PricingStatus.pricingUnavailable,
          pricingFailureKind: PricingFailureKind.pricingUnavailable,
          pricingFailureMessage:
              'This price expired. Tap retry for a fresh estimate.',
          clearBlock: true,
        );
        unawaited(requestPricingEstimate(force: true));
        return;
      }
      state = state.copyWith(
        phase: RideRequestPhase.error,
        errorMessage: message,
      );
    }
  }

  void clearBlocked() {
    state = state.copyWith(
      phase: state.canAdvanceToReview
          ? RideRequestPhase.review
          : RideRequestPhase.compose,
      clearBlock: true,
    );
  }

  void retryAfterError() {
    state = state.copyWith(phase: RideRequestPhase.review, clearError: true);
  }
}

final rideRequestViewModelProvider =
    NotifierProvider.autoDispose<RideRequestViewModel, RideRequestUiState>(
      RideRequestViewModel.new,
    );
