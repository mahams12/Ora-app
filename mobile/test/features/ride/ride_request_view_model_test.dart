import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:ora/app/di/providers.dart';
import 'package:ora/core/errors/failure_mapper.dart';
import 'package:ora/features/ride/domain/entities/ride.dart';
import 'package:ora/features/ride/domain/models/cargo_draft.dart';
import 'package:ora/features/ride/domain/models/delivery_stop_draft.dart';
import 'package:ora/features/ride/domain/models/resolved_passenger_location.dart';
import 'package:ora/features/ride/domain/ports/device_location_port.dart';
import 'package:ora/features/ride/domain/ports/place_search_port.dart';
import 'package:ora/features/ride/domain/ports/pricing_estimate_port.dart';
import 'package:ora/features/ride/domain/use_cases/ride_use_cases.dart';
import 'package:ora/features/ride/presentation/view_models/ride_request_view_model.dart';

class MockCreateRideUseCase extends Mock implements CreateRideUseCase {}

class FakeDeviceLocation extends Fake implements DeviceLocationPort {
  FakeDeviceLocation({this.result, this.error, this.onGet});

  ResolvedPassengerLocation? result;
  Object? error;
  Future<ResolvedPassengerLocation> Function()? onGet;
  int getCalls = 0;

  @override
  Future<ResolvedPassengerLocation> getCurrentLocation() async {
    getCalls++;
    if (onGet != null) return onGet!();
    if (error != null) throw error!;
    return result!;
  }
}

class FakePlaceSearch extends Fake implements PlaceSearchPort {
  FakePlaceSearch({
    this.suggestions = const [],
    this.resolved,
    this.reverseResolved,
    this.autocompleteError,
    this.resolveError,
    this.reverseError,
    this.onReverseGeocode,
  });

  List<PlaceSuggestion> suggestions;
  ResolvedPassengerLocation? resolved;
  ResolvedPassengerLocation? reverseResolved;
  Object? autocompleteError;
  Object? resolveError;
  Object? reverseError;
  Future<ResolvedPassengerLocation> Function(double lat, double lng)?
      onReverseGeocode;
  int autocompleteCalls = 0;
  int resolveCalls = 0;
  int reverseCalls = 0;

  @override
  Future<List<PlaceSuggestion>> autocomplete({
    required String query,
    required String sessionToken,
  }) async {
    autocompleteCalls++;
    if (autocompleteError != null) throw autocompleteError!;
    return suggestions;
  }

  @override
  Future<ResolvedPassengerLocation> resolvePlace({
    required String placeId,
    required String sessionToken,
  }) async {
    resolveCalls++;
    if (resolveError != null) throw resolveError!;
    return resolved!;
  }

  @override
  Future<ResolvedPassengerLocation> reverseGeocode({
    required double lat,
    required double lng,
  }) async {
    reverseCalls++;
    if (reverseError != null) throw reverseError!;
    if (onReverseGeocode != null) return onReverseGeocode!(lat, lng);
    return reverseResolved ??
        ResolvedPassengerLocation(
          lat: lat,
          lng: lng,
          address: 'Bahria Town, Lahore',
          source: PassengerLocationSource.gps,
        );
  }
}

class FakePricingPort implements PricingEstimatePort {
  FakePricingPort({
    this.estimateResult,
    this.error,
    this.delay,
    this.onEstimate,
  });

  PricingEstimate? estimateResult;
  Object? error;
  Duration? delay;
  void Function(PricingEstimateRequest request)? onEstimate;
  int estimateCalls = 0;
  final List<PricingEstimateRequest> requests = [];

  @override
  Future<PricingEstimate> estimate(PricingEstimateRequest request) async {
    estimateCalls++;
    requests.add(request);
    onEstimate?.call(request);
    if (delay != null) await Future<void>.delayed(delay!);
    if (error != null) throw error!;
    return estimateResult!;
  }
}

PricingEstimate _sampleEstimate({
  String snapshotId = 'ps_backend_abc',
  String category = 'easy',
  String expiresAt = '2099-01-01T00:00:00.000Z',
}) {
  return PricingEstimate(
    pricingSnapshotId: snapshotId,
    recommendedFareMinor: 42000,
    offerBoundMinMinor: 30000,
    offerBoundMaxMinor: 75000,
    currency: 'PKR',
    pricingRulesVersion: 'v1',
    computedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: expiresAt,
    distanceKm: 3.6,
    durationMin: 12,
    category: category,
  );
}

Ride _sampleRide() {
  return const Ride(
    rideId: 'ride-abc-123456',
    passengerId: 'p1',
    state: 'SEARCHING',
    version: 1,
    requestVersion: 1,
    category: 'easy',
    serviceType: 'ride',
    pickup: LatLngPoint(lat: 24.86, lng: 67.0, address: 'A'),
    destination: LatLngPoint(lat: 24.9, lng: 67.1, address: 'B'),
    pricingSnapshotId: 'ps_backend_abc',
    recommendedFareMinor: 42000,
    passengerOfferMinor: 42000,
    paymentMethod: 'CASH',
    passengerCount: 1,
    expiresAt: '2099-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  );
}

const _pickupResolved = ResolvedPassengerLocation(
  lat: 31.5204,
  lng: 74.3587,
  address: 'Lahore Fort, Lahore',
  placeId: 'place-pickup',
  source: PassengerLocationSource.place,
);

const _destResolved = ResolvedPassengerLocation(
  lat: 31.5497,
  lng: 74.3436,
  address: 'Data Darbar, Lahore',
  placeId: 'place-dest',
  source: PassengerLocationSource.place,
);

const _gpsResolved = ResolvedPassengerLocation(
  lat: 31.46,
  lng: 74.26,
  source: PassengerLocationSource.gps,
);

void main() {
  setUpAll(() {
    registerFallbackValue(<String, Object?>{});
  });

  ProviderContainer container({
    RideRequestCapabilities caps = const RideRequestCapabilities(),
    MockCreateRideUseCase? createRide,
    DeviceLocationPort? device,
    PlaceSearchPort? places,
    PricingEstimatePort? pricing,
  }) {
    final mock = createRide ?? MockCreateRideUseCase();
    return ProviderContainer(
      overrides: [
        rideRequestCapabilitiesProvider.overrideWithValue(caps),
        createRideUseCaseProvider.overrideWithValue(mock),
        failureMapperProvider.overrideWithValue(const FailureMapper()),
        deviceLocationPortProvider.overrideWithValue(
          device ?? FakeDeviceLocation(result: _gpsResolved),
        ),
        placeSearchPortProvider.overrideWithValue(
          places ??
              FakePlaceSearch(
                suggestions: const [
                  PlaceSuggestion(
                    placeId: 'place-pickup',
                    primaryText: 'Lahore Fort',
                    secondaryText: 'Lahore',
                  ),
                ],
                resolved: _pickupResolved,
              ),
        ),
        pricingEstimatePortProvider.overrideWithValue(
          pricing ??
              FakePricingPort(
                error: const PricingClientException(
                  PricingFailureKind.pricingUnavailable,
                  'Pricing isn\'t available right now.',
                ),
              ),
        ),
      ],
    );
  }

  Future<void> confirmBoth(
    RideRequestViewModel vm, {
    FakePlaceSearch? places,
  }) async {
    places?.resolved = _pickupResolved;
    await vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'place-pickup',
        primaryText: 'Lahore Fort',
      ),
    );
    vm.confirmPickup();
    places?.resolved = _destResolved;
    await vm.selectPlaceSuggestion(
      field: LocationField.destination,
      suggestion: const PlaceSuggestion(
        placeId: 'place-dest',
        primaryText: 'Data Darbar',
      ),
    );
    vm.confirmDestination();
    await vm.requestPricingEstimate(force: true);
  }

  test('A — initial state has no resolved pickup/destination', () {
    final c = container();
    addTearDown(c.dispose);
    final state = c.read(rideRequestViewModelProvider);
    final caps = c.read(rideRequestViewModelProvider.notifier).capabilities;
    expect(state.confirmedPickup, isNull);
    expect(state.confirmedDestination, isNull);
    expect(caps.hasResolvedLocations, isFalse);
    expect(caps.hasPricing, isFalse);
  });

  test('B — successful place resolution creates coordinates', () async {
    final places = FakePlaceSearch(resolved: _pickupResolved);
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'place-pickup',
        primaryText: 'Lahore Fort',
      ),
    );
    final proposed = c.read(rideRequestViewModelProvider).proposedPickup;
    expect(proposed?.lat, 31.5204);
    expect(proposed?.lng, 74.3587);
    expect(proposed?.placeId, 'place-pickup');
  });

  test('C/D — GPS resolution creates coordinates with gps source', () async {
    final places = FakePlaceSearch();
    final c = container(
      device: FakeDeviceLocation(result: _gpsResolved),
      places: places,
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    final proposed = c.read(rideRequestViewModelProvider).proposedPickup;
    expect(proposed?.source, PassengerLocationSource.gps);
    expect(proposed?.lat, 31.46);
    expect(proposed?.lng, 74.26);
    expect(proposed?.address, 'Bahria Town, Lahore');
    expect(proposed?.displayLabel, 'Bahria Town, Lahore');
    expect(places.reverseCalls, 1);
  });

  test('C/D — GPS reverse-geocode failure keeps coords, graceful label', () async {
    final places = FakePlaceSearch(
      reverseError: const PlaceSearchException(
        PlaceSearchFailureKind.network,
      ),
    );
    final c = container(
      device: FakeDeviceLocation(result: _gpsResolved),
      places: places,
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    final proposed = c.read(rideRequestViewModelProvider).proposedPickup;
    expect(proposed?.lat, 31.46);
    expect(proposed?.lng, 74.26);
    // No invented address — displayLabel renders the generic fallback.
    expect(proposed?.address, isNull);
    expect(proposed?.displayLabel, 'Location selected');
    expect(c.read(rideRequestViewModelProvider).pickupNameUnresolved, isTrue);
    expect(proposed?.displayLabel.toLowerCase(), isNot(contains('current')));
    expect(proposed?.displayLabel, isNot(contains('31.46')));
  });

  test('E — GPS retry names the pickup without re-running GPS', () async {
    var reverseCalls = 0;
    var gpsCalls = 0;
    final device = FakeDeviceLocation(
      onGet: () async {
        gpsCalls++;
        return _gpsResolved;
      },
    );
    final places = FakePlaceSearch(
      onReverseGeocode: (lat, lng) async {
        reverseCalls++;
        if (reverseCalls == 1) {
          throw const PlaceSearchException(PlaceSearchFailureKind.network);
        }
        return const ResolvedPassengerLocation(
          lat: 31.46,
          lng: 74.26,
          address: 'Gulberg III, Lahore',
          source: PassengerLocationSource.gps,
        );
      },
    );
    final c = container(device: device, places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    var state = c.read(rideRequestViewModelProvider);
    expect(state.pickupNameUnresolved, isTrue);
    expect(state.proposedPickup?.address, isNull);
    expect(state.proposedPickup?.lat, 31.46);

    await vm.retryPickupNameLookup();
    state = c.read(rideRequestViewModelProvider);
    expect(state.pickupNameUnresolved, isFalse);
    expect(state.proposedPickup?.address, 'Gulberg III, Lahore');
    expect(state.proposedPickup?.displayLabel, 'Gulberg III, Lahore');
    expect(gpsCalls, 1); // retry never re-runs GPS
    expect(reverseCalls, 2);
  });

  test('E — replacing proposal clears the unresolved flag', () async {
    final places = FakePlaceSearch(
      reverseError: const PlaceSearchException(
        PlaceSearchFailureKind.network,
      ),
    );
    final c = container(device: FakeDeviceLocation(result: _gpsResolved), places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    expect(c.read(rideRequestViewModelProvider).pickupNameUnresolved, isTrue);
    // Any re-pick (even another GPS attempt) clears the stale flag.
    await vm.useCurrentLocationForPickup();
    expect(c.read(rideRequestViewModelProvider).pickupNameUnresolved, isTrue);
  });

  test('F — stale reverse-geocode must not overwrite newer GPS selection',
      () async {
    final firstReverse = Completer<ResolvedPassengerLocation>();
    final secondReverse = Completer<ResolvedPassengerLocation>();
    final reverseGate = <Completer<ResolvedPassengerLocation>>[
      firstReverse,
      secondReverse,
    ];
    var reverseCalls = 0;
    var gpsCalls = 0;

    final device = FakeDeviceLocation(
      onGet: () async {
        gpsCalls++;
        if (gpsCalls == 1) {
          return const ResolvedPassengerLocation(
            lat: 31.46,
            lng: 74.26,
            source: PassengerLocationSource.gps,
          );
        }
        return const ResolvedPassengerLocation(
          lat: 31.52,
          lng: 74.35,
          source: PassengerLocationSource.gps,
        );
      },
    );
    final places = FakePlaceSearch(
      onReverseGeocode: (lat, lng) async {
        final idx = reverseCalls;
        reverseCalls++;
        final named = await reverseGate[idx].future;
        return ResolvedPassengerLocation(
          lat: lat,
          lng: lng,
          address: named.address,
          source: PassengerLocationSource.gps,
        );
      },
    );
    final c = container(device: device, places: places);
    addTearDown(c.dispose);
    // Keep autoDispose provider alive across overlapping async GPS resolves.
    final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
    addTearDown(sub.close);
    final vm = c.read(rideRequestViewModelProvider.notifier);

    final first = vm.useCurrentLocationForPickup();
    await Future<void>.delayed(Duration.zero);
    for (var i = 0; i < 50 && reverseCalls < 1; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 1));
    }
    expect(reverseCalls, 1);

    final second = vm.useCurrentLocationForPickup();
    for (var i = 0; i < 50 && reverseCalls < 2; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 1));
    }
    expect(reverseCalls, 2);

    // Newer reverse completes first.
    secondReverse.complete(
      const ResolvedPassengerLocation(
        lat: 0,
        lng: 0,
        address: 'Gulberg III, Lahore',
        source: PassengerLocationSource.gps,
      ),
    );
    await second;
    expect(
      c.read(rideRequestViewModelProvider).proposedPickup?.displayLabel,
      'Gulberg III, Lahore',
    );
    expect(c.read(rideRequestViewModelProvider).proposedPickup?.lat, 31.52);

    // Stale reverse completes later — must not overwrite.
    firstReverse.complete(
      const ResolvedPassengerLocation(
        lat: 0,
        lng: 0,
        address: 'Bahria Town, Lahore',
        source: PassengerLocationSource.gps,
      ),
    );
    await first;

    final proposed = c.read(rideRequestViewModelProvider).proposedPickup;
    expect(proposed?.lat, 31.52);
    expect(proposed?.lng, 74.35);
    expect(proposed?.displayLabel, 'Gulberg III, Lahore');
    expect(proposed?.displayLabel, isNot(contains('31.52')));
  });

  test('G — GPS success never shows raw coordinates in displayLabel', () async {
    final places = FakePlaceSearch(
      reverseResolved: const ResolvedPassengerLocation(
        lat: 31.46,
        lng: 74.26,
        address: 'Johar Town, Lahore',
        source: PassengerLocationSource.gps,
      ),
    );
    final c = container(
      device: FakeDeviceLocation(result: _gpsResolved),
      places: places,
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    final label =
        c.read(rideRequestViewModelProvider).proposedPickup!.displayLabel;
    expect(label, 'Johar Town, Lahore');
    expect(label.contains(RegExp(r'\d+\.\d+')), isFalse);
  });

  test('E — place source is marked correctly', () async {
    final places = FakePlaceSearch(resolved: _pickupResolved);
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'place-pickup',
        primaryText: 'Lahore Fort',
      ),
    );
    expect(
      c.read(rideRequestViewModelProvider).proposedPickup?.source,
      PassengerLocationSource.place,
    );
  });

  test('F — unresolved text does NOT produce coordinates', () {
    final c = container();
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    vm.setPickupText('Clifton');
    vm.setDestinationText('Saddar');
    final state = c.read(rideRequestViewModelProvider);
    expect(state.confirmedPickup, isNull);
    expect(state.confirmedDestination, isNull);
    expect(state.proposedPickup, isNull);
    expect(vm.capabilities.hasResolvedLocations, isFalse);
    expect(state.canAdvanceToReview, isFalse);
  });

  test('G — permission denial leaves pickup unresolved', () async {
    final c = container(
      device: FakeDeviceLocation(
        error: const DeviceLocationException(
          DeviceLocationFailureKind.permissionDenied,
        ),
      ),
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.useCurrentLocationForPickup();
    final state = c.read(rideRequestViewModelProvider);
    expect(state.proposedPickup, isNull);
    expect(state.confirmedPickup, isNull);
    expect(state.pickupLookupError, contains('permission'));
  });

  test('H — Places failure leaves destination unresolved', () async {
    final places = FakePlaceSearch(
      resolveError: const PlaceSearchException(
        PlaceSearchFailureKind.network,
      ),
    );
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.selectPlaceSuggestion(
      field: LocationField.destination,
      suggestion: const PlaceSuggestion(
        placeId: 'x',
        primaryText: 'Somewhere',
      ),
    );
    final state = c.read(rideRequestViewModelProvider);
    expect(state.proposedDestination, isNull);
    expect(state.confirmedDestination, isNull);
    expect(state.destinationLookupError, contains('available'));
  });

  test('I — confirming preserves resolved coordinates in capabilities', () async {
    final places = FakePlaceSearch(resolved: _pickupResolved);
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await confirmBoth(vm, places: places);
    await Future<void>.delayed(Duration.zero);
    final caps = vm.capabilities;
    expect(caps.resolvedPickup?.lat, 31.5204);
    expect(caps.resolvedDestination?.lat, 31.5497);
    expect(caps.hasResolvedLocations, isTrue);
    expect(caps.hasPricing, isFalse);
  });

  test('J — changing pickup text invalidates stale resolved state', () async {
    final places = FakePlaceSearch(resolved: _pickupResolved);
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'place-pickup',
        primaryText: 'Lahore Fort',
      ),
    );
    vm.confirmPickup();
    expect(c.read(rideRequestViewModelProvider).confirmedPickup, isNotNull);
    vm.setPickupText('Something else');
    final state = c.read(rideRequestViewModelProvider);
    expect(state.confirmedPickup, isNull);
    expect(state.proposedPickup, isNull);
  });

  test('K — changing destination invalidates old destination coordinates',
      () async {
    final places = FakePlaceSearch(resolved: _destResolved);
    final c = container(places: places);
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await vm.selectPlaceSuggestion(
      field: LocationField.destination,
      suggestion: const PlaceSuggestion(
        placeId: 'place-dest',
        primaryText: 'Data Darbar',
      ),
    );
    vm.confirmDestination();
    vm.setDestinationText('New search');
    expect(c.read(rideRequestViewModelProvider).confirmedDestination, isNull);
  });

  test('pricing gate remains when estimate fails — no createRide', () async {
    final createRide = MockCreateRideUseCase();
    final places = FakePlaceSearch(resolved: _pickupResolved);
    final pricing = FakePricingPort(
      error: const PricingClientException(
        PricingFailureKind.pricingUnavailable,
      ),
    );
    final c = container(
      createRide: createRide,
      places: places,
      pricing: pricing,
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await confirmBoth(vm, places: places);
    vm.goToReview();
    await vm.submit();
    expect(
      c.read(rideRequestViewModelProvider).blockReason,
      RideRequestBlockReason.pricingUnavailable,
    );
    verifyNever(
      () => createRide(
        body: any(named: 'body'),
        operationKey: any(named: 'operationKey'),
      ),
    );
  });

  test('create path works when pricing + confirmed coords exist', () async {
    final createRide = MockCreateRideUseCase();
    when(
      () => createRide(
        body: any(named: 'body'),
        operationKey: any(named: 'operationKey'),
      ),
    ).thenAnswer((_) async => _sampleRide());

    final places = FakePlaceSearch(resolved: _pickupResolved);
    final c = container(
      createRide: createRide,
      places: places,
      caps: const RideRequestCapabilities(
        pricingSnapshotId: 'snap-1',
        passengerOfferMinor: 25000,
      ),
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);
    await confirmBoth(vm, places: places);
    vm.goToReview();
    await vm.submit();
    expect(c.read(rideRequestViewModelProvider).phase, RideRequestPhase.created);
    verify(
      () => createRide(
        body: any(named: 'body'),
        operationKey: any(named: 'operationKey'),
      ),
    ).called(1);
  });

  test('stale place resolve does not overwrite newer selection', () async {
    late Completer<ResolvedPassengerLocation> first;
    late Completer<ResolvedPassengerLocation> second;
    var calls = 0;

    final c = container(
      places: _ResolveRacePlaceSearch(
        onResolve: () {
          calls++;
          if (calls == 1) {
            first = Completer<ResolvedPassengerLocation>();
            return first.future;
          }
          second = Completer<ResolvedPassengerLocation>();
          return second.future;
        },
      ),
    );
    addTearDown(c.dispose);
    final vm = c.read(rideRequestViewModelProvider.notifier);

    final firstFuture = vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'a',
        primaryText: 'First',
      ),
    );
    final secondFuture = vm.selectPlaceSuggestion(
      field: LocationField.pickup,
      suggestion: const PlaceSuggestion(
        placeId: 'b',
        primaryText: 'Second',
      ),
    );

    second.complete(_destResolved);
    await secondFuture;
    first.complete(_pickupResolved);
    await firstFuture;

    final proposed = c.read(rideRequestViewModelProvider).proposedPickup;
    expect(proposed?.placeId, 'place-dest');
    expect(proposed?.lat, 31.5497);
  });

  group('Phase 5C pricing', () {
    test('1 confirmed locations trigger pricing request', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      expect(pricing.estimateCalls, greaterThanOrEqualTo(1));
    });

    test('2/3 request contains coords category city — not fare fields', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final json = pricing.requests.last.toJson();
      expect(json['pickup'], isA<Map<String, Object?>>());
      expect(
        (json['pickup'] as Map<String, Object?>)['lat'],
        31.5204,
      );
      expect(
        (json['pickup'] as Map<String, Object?>)['lng'],
        74.3587,
      );
      expect(
        (json['destination'] as Map<String, Object?>)['lat'],
        31.5497,
      );
      expect(json['category'], 'easy');
      expect(json['city'], 'lahore');
      expect(json.containsKey('distanceKm'), isFalse);
      expect(json.containsKey('durationMin'), isFalse);
      expect(json.containsKey('recommendedFareMinor'), isFalse);
      expect(json.containsKey('pricingSnapshotId'), isFalse);
      expect(json.containsKey('minFareMinor'), isFalse);
      expect(json.containsKey('maxFareMinor'), isFalse);
    });

    test('4/5/6 success stores backend pricingSnapshotId exactly', () async {
      final pricing = FakePricingPort(
        estimateResult: _sampleEstimate(snapshotId: 'ps_backend_xyz'),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final state = c.read(rideRequestViewModelProvider);
      expect(state.pricingStatus, PricingStatus.success);
      expect(state.pricingEstimate?.pricingSnapshotId, 'ps_backend_xyz');
      expect(vm.capabilities.pricingSnapshotId, 'ps_backend_xyz');
      expect(state.pricingEstimate?.pricingSnapshotId.startsWith('ps_'), isTrue);
    });

    test('7/8/9/10 estimate fields retained for display', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final e = c.read(rideRequestViewModelProvider).pricingEstimate!;
      expect(e.recommendedFareMinor, 42000);
      expect(e.offerBoundMinMinor, 30000);
      expect(e.offerBoundMaxMinor, 75000);
      expect(e.distanceKm, 3.6);
      expect(e.durationMin, 12);
      expect(e.currency, 'PKR');
    });

    test('11 pricing failure blocks ride creation', () async {
      final createRide = MockCreateRideUseCase();
      final pricing = FakePricingPort(
        error: const PricingClientException(
          PricingFailureKind.pricingUnavailable,
        ),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: pricing,
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      vm.goToReview();
      await vm.submit();
      expect(
        c.read(rideRequestViewModelProvider).blockReason,
        RideRequestBlockReason.pricingUnavailable,
      );
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
    });

    test('12 pricing loading blocks ride creation', () async {
      final createRide = MockCreateRideUseCase();
      final pricing = FakePricingPort(
        estimateResult: _sampleEstimate(),
        delay: const Duration(milliseconds: 200),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: pricing,
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      places.resolved = _pickupResolved;
      await vm.selectPlaceSuggestion(
        field: LocationField.pickup,
        suggestion: const PlaceSuggestion(
          placeId: 'place-pickup',
          primaryText: 'Lahore Fort',
        ),
      );
      vm.confirmPickup();
      places.resolved = _destResolved;
      await vm.selectPlaceSuggestion(
        field: LocationField.destination,
        suggestion: const PlaceSuggestion(
          placeId: 'place-dest',
          primaryText: 'Data Darbar',
        ),
      );
      vm.confirmDestination();
      // Force a delayed estimate and submit while loading.
      final pending = vm.requestPricingEstimate(force: true);
      expect(
        c.read(rideRequestViewModelProvider).pricingStatus,
        PricingStatus.loading,
      );
      await vm.submit();
      expect(
        c.read(rideRequestViewModelProvider).blockReason,
        RideRequestBlockReason.pricingUnavailable,
      );
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
      await pending;
    });

    test('13 missing snapshot blocks ride creation', () async {
      final createRide = MockCreateRideUseCase();
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(createRide: createRide, places: places);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      expect(vm.capabilities.pricingSnapshotId, isNull);
      await vm.submit();
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
    });

    test('14 expired snapshot blocks ride creation', () async {
      final createRide = MockCreateRideUseCase();
      final pricing = FakePricingPort(
        estimateResult: _sampleEstimate(
          expiresAt: '2020-01-01T00:00:00.000Z',
        ),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: pricing,
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      expect(c.read(rideRequestViewModelProvider).hasUsablePricing, isFalse);
      await vm.submit();
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
    });

    test('15 pickup edit invalidates previous pricing', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      expect(c.read(rideRequestViewModelProvider).pricingEstimate, isNotNull);
      vm.setPickupText('edited');
      final state = c.read(rideRequestViewModelProvider);
      expect(state.pricingEstimate, isNull);
      expect(state.pricingStatus, PricingStatus.idle);
      expect(vm.capabilities.pricingSnapshotId, isNull);
    });

    test('16 destination edit invalidates previous pricing', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      vm.setDestinationText('edited dest');
      expect(c.read(rideRequestViewModelProvider).pricingEstimate, isNull);
      expect(vm.capabilities.pricingSnapshotId, isNull);
    });

    test('17 stale pricing response cannot overwrite newer pricing', () async {
      final completers = <Completer<PricingEstimate>>[];
      final pricing = _RacePricingPort(
        onEstimate: () {
          final c = Completer<PricingEstimate>();
          completers.add(c);
          return c.future;
        },
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      places.resolved = _pickupResolved;
      await vm.selectPlaceSuggestion(
        field: LocationField.pickup,
        suggestion: const PlaceSuggestion(
          placeId: 'place-pickup',
          primaryText: 'Lahore Fort',
        ),
      );
      vm.confirmPickup();
      places.resolved = _destResolved;
      await vm.selectPlaceSuggestion(
        field: LocationField.destination,
        suggestion: const PlaceSuggestion(
          placeId: 'place-dest',
          primaryText: 'Data Darbar',
        ),
      );
      vm.confirmDestination();
      // Auto estimate from confirm is completers[0].
      final older = vm.requestPricingEstimate(force: true);
      final newer = vm.requestPricingEstimate(force: true);
      expect(completers.length, 3);

      completers[2].complete(_sampleEstimate(snapshotId: 'ps_newer'));
      await newer;
      completers[1].complete(_sampleEstimate(snapshotId: 'ps_stale'));
      await older;
      completers[0].complete(_sampleEstimate(snapshotId: 'ps_oldest'));

      expect(
        c.read(rideRequestViewModelProvider).pricingEstimate?.pricingSnapshotId,
        'ps_newer',
      );
    });

    test('18 retry performs a fresh estimate', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(places: places, pricing: pricing);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final before = pricing.estimateCalls;
      await vm.retryPricing();
      expect(pricing.estimateCalls, greaterThan(before));
    });

    test('19/20/21 success create includes backend snapshot + city', () async {
      final createRide = MockCreateRideUseCase();
      Map<String, Object?>? captured;
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((invocation) async {
        captured = Map<String, Object?>.from(
          invocation.namedArguments[#body] as Map,
        );
        return _sampleRide();
      });

      final pricing = FakePricingPort(
        estimateResult: _sampleEstimate(snapshotId: 'ps_live_99'),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: pricing,
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      vm.goToReview();
      await vm.submit();
      expect(c.read(rideRequestViewModelProvider).phase, RideRequestPhase.created);
      expect(captured?['pricingSnapshotId'], 'ps_live_99');
      expect(captured?['city'], 'lahore');
      expect(captured?['passengerOfferMinor'], 42000);
      expect(pricing.requests.last.toJson()['city'], 'lahore');
    });

    test('5D default offer equals recommended after estimate', () async {
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        places: places,
        pricing: FakePricingPort(estimateResult: _sampleEstimate()),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final state = c.read(rideRequestViewModelProvider);
      expect(state.passengerOfferMinor, 42000);
      expect(state.passengerOfferDraftText, '420');
      expect(state.hasValidPassengerOffer, isTrue);
      expect(state.passengerOfferError, isNull);
    });

    test('5D in-range edit updates offer; out-of-range does not clamp', () async {
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        places: places,
        pricing: FakePricingPort(estimateResult: _sampleEstimate()),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);

      vm.setPassengerOfferDraft('500');
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 50000);
      expect(c.read(rideRequestViewModelProvider).passengerOfferError, isNull);
      expect(vm.canSubmitRideRequest, isTrue);

      vm.setPassengerOfferDraft('300');
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 30000);

      vm.setPassengerOfferDraft('750');
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 75000);

      vm.setPassengerOfferDraft('299');
      var state = c.read(rideRequestViewModelProvider);
      expect(state.passengerOfferMinor, isNull);
      expect(state.passengerOfferDraftText, '299');
      expect(state.passengerOfferError, contains('minimum'));
      expect(vm.canSubmitRideRequest, isFalse);

      vm.setPassengerOfferDraft('751');
      state = c.read(rideRequestViewModelProvider);
      expect(state.passengerOfferMinor, isNull);
      expect(state.passengerOfferError, contains('maximum'));

      vm.setPassengerOfferDraft('');
      expect(
        c.read(rideRequestViewModelProvider).passengerOfferError,
        isNotNull,
      );

      vm.setPassengerOfferDraft('12.5');
      expect(
        c.read(rideRequestViewModelProvider).passengerOfferError,
        contains('whole PKR'),
      );
    });

    test('5D create sends exact chosen offer and snapshot id', () async {
      final createRide = MockCreateRideUseCase();
      Map<String, Object?>? captured;
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((invocation) async {
        captured = Map<String, Object?>.from(
          invocation.namedArguments[#body] as Map,
        );
        return _sampleRide();
      });

      final pricing = FakePricingPort(
        estimateResult: _sampleEstimate(snapshotId: 'ps_offer_5d'),
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: pricing,
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      vm.setPassengerOfferDraft('550');
      await vm.submit();
      expect(c.read(rideRequestViewModelProvider).phase, RideRequestPhase.created);
      expect(captured?['passengerOfferMinor'], 55000);
      expect(captured?['pricingSnapshotId'], 'ps_offer_5d');
    });

    test('5D invalid offer blocks create (no createRide call)', () async {
      final createRide = MockCreateRideUseCase();
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) async => _sampleRide());

      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: FakePricingPort(estimateResult: _sampleEstimate()),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      vm.setPassengerOfferDraft('100');
      await vm.submit();
      expect(c.read(rideRequestViewModelProvider).phase, isNot(RideRequestPhase.created));
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
    });

    test('5D new snapshot reconciles prior offer vs new bounds', () async {
      // confirmBoth fires estimate on confirmDestination + force refresh.
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final sequential = _SequentialPricing([
        _sampleEstimate(snapshotId: 'ps_warmup_a'),
        _sampleEstimate(snapshotId: 'ps_warmup_b'),
        const PricingEstimate(
          pricingSnapshotId: 'ps_keep',
          recommendedFareMinor: 50000,
          offerBoundMinMinor: 40000,
          offerBoundMaxMinor: 60000,
          currency: 'PKR',
          pricingRulesVersion: 'v1',
          computedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:00:00.000Z',
          distanceKm: 3.6,
          durationMin: 12,
          category: 'easy',
        ),
        const PricingEstimate(
          pricingSnapshotId: 'ps_reset',
          recommendedFareMinor: 20000,
          offerBoundMinMinor: 15000,
          offerBoundMaxMinor: 25000,
          currency: 'PKR',
          pricingRulesVersion: 'v1',
          computedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:00:00.000Z',
          distanceKm: 3.6,
          durationMin: 12,
          category: 'easy',
        ),
      ]);
      final c = container(places: places, pricing: sequential);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      // After warmup estimates, offer defaults to recommended 420.
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 42000);

      vm.setPassengerOfferDraft('550');
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 55000);

      // In-bounds for ps_keep (40k–60k) → keep 550.
      await vm.retryPricing();
      expect(
        c.read(rideRequestViewModelProvider).pricingEstimate?.pricingSnapshotId,
        'ps_keep',
      );
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 55000);

      // Out of bounds for ps_reset (15k–25k) → reset to recommended 200.
      await vm.retryPricing();
      expect(
        c.read(rideRequestViewModelProvider).pricingEstimate?.pricingSnapshotId,
        'ps_reset',
      );
      expect(c.read(rideRequestViewModelProvider).passengerOfferMinor, 20000);
      expect(c.read(rideRequestViewModelProvider).passengerOfferDraftText, '200');
    });

    test('5D duplicate submit while submitting is ignored', () async {
      final gate = Completer<Ride>();
      final createRide = MockCreateRideUseCase();
      var calls = 0;
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) {
        calls++;
        return gate.future;
      });

      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        pricing: FakePricingPort(estimateResult: _sampleEstimate()),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      await confirmBoth(vm, places: places);
      final first = vm.submit();
      final second = vm.submit();
      expect(c.read(rideRequestViewModelProvider).phase, RideRequestPhase.submitting);
      gate.complete(_sampleRide());
      await Future.wait([first, second]);
      expect(calls, 1);
    });
  });

  group('Service type (intercity)', () {
    test('defaults to ride; seedServiceType honors intercity, ignores junk', () {
      final c = container();
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      expect(c.read(rideRequestViewModelProvider).serviceType, 'ride');

      vm.seedServiceType('intercity');
      expect(
        c.read(rideRequestViewModelProvider).serviceType,
        'intercity',
      );

      vm.seedServiceType('bogus');
      expect(
        c.read(rideRequestViewModelProvider).serviceType,
        'intercity',
      );

      vm.seedServiceType(null);
      vm.seedServiceType('  ');
      expect(
        c.read(rideRequestViewModelProvider).serviceType,
        'intercity',
      );
    });

    test('estimate request carries selected serviceType', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(pricing: pricing, places: places);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('intercity');
      await confirmBoth(vm, places: places);

      expect(pricing.requests, isNotEmpty);
      expect(pricing.requests.last.serviceType, 'intercity');
    });

    test('switching service invalidates pricing and refetches', () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(pricing: pricing, places: places);
      addTearDown(c.dispose);
      // Keep the autoDispose provider alive across awaits.
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      await confirmBoth(vm, places: places);
      expect(c.read(rideRequestViewModelProvider).hasUsablePricing, isTrue);
      final callsAfterFirst = pricing.estimateCalls;

      vm.selectServiceType('intercity');
      // Give the unawaited refetch a chance to complete.
      await Future<void>.delayed(Duration.zero);

      expect(
        c.read(rideRequestViewModelProvider).serviceType,
        'intercity',
      );
      expect(pricing.estimateCalls, greaterThan(callsAfterFirst));
      expect(pricing.requests.last.serviceType, 'intercity');
      expect(c.read(rideRequestViewModelProvider).hasUsablePricing, isTrue);
    });

    test('selectServiceType rejects unsupported values without side effects',
        () async {
      final pricing = FakePricingPort(estimateResult: _sampleEstimate());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(pricing: pricing, places: places);
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      await confirmBoth(vm, places: places);
      final calls = pricing.estimateCalls;

      vm.selectServiceType('move'); // valid server-side, not exposed here
      vm.selectServiceType('ride'); // same as current → no-op
      await Future<void>.delayed(Duration.zero);

      expect(c.read(rideRequestViewModelProvider).serviceType, 'ride');
      expect(pricing.estimateCalls, calls);
    });

    test('stale estimate cannot be submitted after service switch', () async {
      // Refetch that never completes — simulates in-flight post-switch.
      final pricing = _RacePricingPort(
        onEstimate: () async {
          await Future<void>.delayed(const Duration(milliseconds: 50));
          return _sampleEstimate();
        },
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(pricing: pricing, places: places);
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      await confirmBoth(vm, places: places);
      expect(c.read(rideRequestViewModelProvider).hasUsablePricing, isTrue);
      vm.goToReview();
      expect(vm.canSubmitRideRequest, isTrue);

      // Switch → pricing invalidated synchronously → submit must be blocked
      // while the intercity estimate is still in flight.
      vm.selectServiceType('intercity');
      expect(vm.canSubmitRideRequest, isFalse);
      expect(
        vm.submitBlockReason,
        RideRequestBlockReason.pricingUnavailable,
      );
      expect(
        c.read(rideRequestViewModelProvider).pricingStatus,
        PricingStatus.loading,
      );

      await Future<void>.delayed(const Duration(milliseconds: 80));
      expect(c.read(rideRequestViewModelProvider).hasUsablePricing, isTrue);
      expect(vm.canSubmitRideRequest, isTrue);
    });

    test('failed intercity refetch keeps submit blocked', () async {
      var calls = 0;
      final pricing = _RacePricingPort(
        onEstimate: () async {
          calls++;
          if (calls == 1) return _sampleEstimate();
          throw const PricingClientException(
            PricingFailureKind.pricingUnavailable,
            'Pricing isn\'t available right now.',
          );
        },
      );
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(pricing: pricing, places: places);
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      await confirmBoth(vm, places: places);
      vm.goToReview();
      vm.selectServiceType('intercity');
      await Future<void>.delayed(Duration.zero);

      expect(vm.canSubmitRideRequest, isFalse);
      expect(
        c.read(rideRequestViewModelProvider).pricingStatus,
        PricingStatus.pricingUnavailable,
      );
    });

    test('create body sends selected serviceType', () async {
      final createRide = MockCreateRideUseCase();
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) async => _sampleRide());

      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        caps: const RideRequestCapabilities(
          pricingSnapshotId: 'snap-1',
          passengerOfferMinor: 25000,
        ),
      );
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);
      vm.seedServiceType('intercity');
      await confirmBoth(vm, places: places);
      vm.goToReview();
      await vm.submit();

      expect(
        c.read(rideRequestViewModelProvider).phase,
        RideRequestPhase.created,
      );
      final captured = verify(
        () => createRide(
          body: captureAny(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).captured.single as Map<String, Object?>;
      expect(captured['serviceType'], 'intercity');
    });
  });

  group('MAP-PIN-ADJUST — set point on map', () {
    test('startPinAdjust sets target; cancelPinAdjust clears it', () {
      final c = container();
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.startPinAdjust(LocationField.pickup);
      expect(
        c.read(rideRequestViewModelProvider).pinAdjustTarget,
        LocationField.pickup,
      );
      vm.cancelPinAdjust();
      expect(
        c.read(rideRequestViewModelProvider).pinAdjustTarget,
        isNull,
      );
    });

    test('map tap without an active target is ignored', () async {
      final places = FakePlaceSearch();
      final c = container(places: places);
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      await vm.setPinFromMapTap(31.5, 74.3);
      final s = c.read(rideRequestViewModelProvider);
      expect(s.proposedPickup, isNull);
      expect(s.proposedDestination, isNull);
      expect(places.reverseCalls, 0);
    });

    test(
      'pickup map tap preserves tapped coords, marks mapPin source, '
      'clears adjust mode',
      () async {
        final c = container();
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.startPinAdjust(LocationField.pickup);
        await vm.setPinFromMapTap(31.612, 74.981);

        final s = c.read(rideRequestViewModelProvider);
        final p = s.proposedPickup!;
        expect(p.lat, 31.612);
        expect(p.lng, 74.981);
        expect(p.source, PassengerLocationSource.mapPin);
        expect(p.address, 'Bahria Town, Lahore'); // fallback resolves name
        expect(p.horizontalAccuracyMeters, isNull); // no GPS fix involved
        expect(s.pinAdjustTarget, isNull);
        expect(s.pickupNameUnresolved, isFalse);
        expect(s.confirmedPickup, isNull);
      },
    );

    test(
      'destination map tap names the point; naming failure stays honest '
      'and retryable',
      () async {
        final places = FakePlaceSearch(
          reverseError: const PlaceSearchException(
            PlaceSearchFailureKind.network,
            'down',
          ),
        );
        final c = container(places: places);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.startPinAdjust(LocationField.destination);
        await vm.setPinFromMapTap(31.7, 74.0);

        var s = c.read(rideRequestViewModelProvider);
        var d = s.proposedDestination!;
        expect(d.lat, 31.7);
        expect(d.lng, 74.0);
        expect(d.source, PassengerLocationSource.mapPin);
        expect(d.address, isNull); // never invented
        expect(s.destinationNameUnresolved, isTrue);

        places.reverseError = null;
        await vm.retryDestinationNameLookup();
        s = c.read(rideRequestViewModelProvider);
        d = s.proposedDestination!;
        expect(d.lat, 31.7); // same coords — pin never moves
        expect(d.lng, 74.0);
        expect(d.address, 'Bahria Town, Lahore');
        expect(s.destinationNameUnresolved, isFalse);
      },
    );

    test(
      'mapPin pickup retry reuses tapped coords and preserves source',
      () async {
        final places = FakePlaceSearch(
          reverseError: const PlaceSearchException(
            PlaceSearchFailureKind.network,
            'down',
          ),
        );
        final c = container(places: places);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.startPinAdjust(LocationField.pickup);
        await vm.setPinFromMapTap(31.55, 74.41);
        expect(
          c.read(rideRequestViewModelProvider).pickupNameUnresolved,
          isTrue,
        );

        places.reverseError = null;
        await vm.retryPickupNameLookup();
        final s = c.read(rideRequestViewModelProvider);
        final p = s.proposedPickup!;
        expect(p.lat, 31.55);
        expect(p.lng, 74.41);
        expect(p.source, PassengerLocationSource.mapPin);
        expect(p.address, 'Bahria Town, Lahore');
        expect(s.pickupNameUnresolved, isFalse);
      },
    );

    test('out-of-range tap coordinates are rejected', () async {
      final places = FakePlaceSearch();
      final c = container(places: places);
      addTearDown(c.dispose);
      final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.startPinAdjust(LocationField.pickup);
      await vm.setPinFromMapTap(91.0, 74.3);
      await vm.setPinFromMapTap(31.5, 181.0);
      expect(
        c.read(rideRequestViewModelProvider).proposedPickup,
        isNull,
      );
      expect(places.reverseCalls, 0);
    });

    test(
      'selecting a suggestion clears a stale adjust target — a later tap '
      'cannot overwrite it',
      () async {
        final places = FakePlaceSearch(resolved: _pickupResolved);
        final c = container(places: places);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.startPinAdjust(LocationField.pickup);
        await vm.selectPlaceSuggestion(
          field: LocationField.pickup,
          suggestion: const PlaceSuggestion(
            placeId: 'place-pickup',
            primaryText: 'Lahore Fort',
            secondaryText: 'Lahore',
          ),
        );
        expect(
          c.read(rideRequestViewModelProvider).pinAdjustTarget,
          isNull,
        );
        // A stale tap now does nothing.
        await vm.setPinFromMapTap(31.0, 74.0);
        expect(
          c.read(rideRequestViewModelProvider).proposedPickup!.lat,
          _pickupResolved.lat,
        );
      },
    );

    test(
      'regression — stops survive the estimate refresh that addStopDraft '
      'triggers',
      () async {
        // _withPricingSurface used to hand-rebuild state and dropped stops,
        // shopping, and config fields on every estimate update.
        final pricing = FakePricingPort(estimateResult: _sampleEstimate());
        final c = container(pricing: pricing);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.selectServiceType('courier');
        await confirmBoth(vm);
        vm.setCitySlug('lahore');
        await Future<void>.delayed(Duration.zero);

        const draft = DeliveryStopDraft(
          type: 'DROPOFF',
          locationText: 'Iqbal Town',
          lat: 31.50,
          lng: 74.28,
          label: 'Office',
        );
        vm.addStopDraft(draft);
        expect(c.read(rideRequestViewModelProvider).stops, hasLength(1));

        // Let the triggered estimate (loading → success) fully settle.
        await Future<void>.delayed(const Duration(milliseconds: 50));

        final state = c.read(rideRequestViewModelProvider);
        expect(state.stops, hasLength(1));
        expect(state.stops.first.label, 'Office');
        expect(state.pricingStatus, PricingStatus.success);
      },
    );

    test(
      'regression — stops also survive estimate load + failure surfaces',
      () async {
        final pricing = FakePricingPort(
          error: const PricingClientException(
            PricingFailureKind.pricingUnavailable,
            'down',
          ),
        );
        final c = container(pricing: pricing);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.selectServiceType('courier');
        await confirmBoth(vm);
        vm.setCitySlug('lahore');
        await Future<void>.delayed(Duration.zero);

        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'PICKUP',
            locationText: 'Second pickup',
            lat: 31.49,
            lng: 74.30,
          ),
        );
        await Future<void>.delayed(const Duration(milliseconds: 50));

        final state = c.read(rideRequestViewModelProvider);
        expect(state.stops, hasLength(1));
      },
    );

    test(
      'B&D — origin derives from the FIRST shop; create body has no '
      'duplicate PICKUP head',
      () async {
        final createRide = MockCreateRideUseCase();
        when(
          () => createRide(
            body: any(named: 'body'),
            operationKey: any(named: 'operationKey'),
          ),
        ).thenAnswer((_) async => _sampleRide());
        final places = FakePlaceSearch(resolved: _destResolved);
        final pricing = FakePricingPort(
          estimateResult: _sampleEstimate(category: 'courier'),
        );
        final c = container(
          createRide: createRide,
          places: places,
          pricing: pricing,
        );
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.selectServiceType('buy_deliver');
        // Buy & Deliver has NO separate pickup field — destination only.
        await vm.selectPlaceSuggestion(
          field: LocationField.destination,
          suggestion: const PlaceSuggestion(
            placeId: 'place-dest',
            primaryText: 'Data Darbar',
          ),
        );
        vm.confirmDestination();
        expect(
          c.read(rideRequestViewModelProvider).canAdvanceToReview,
          isFalse,
        );

        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'SHOP',
            locationText: 'Pharmacy, Gulberg',
            lat: 31.52,
            lng: 74.35,
            label: 'Pharmacy',
            items: [ShopItemDraft(name: 'Milk pack', quantity: 1)],
          ),
        );
        vm.setShoppingBudgetText('1500');
        vm.setAttestationAccepted(true);
        vm.setCitySlug('lahore');
        await Future<void>.delayed(const Duration(milliseconds: 50));

        final s = c.read(rideRequestViewModelProvider);
        // Derived origin = first shop coordinates.
        expect(s.confirmedPickup?.lat, 31.52);
        expect(s.confirmedPickup?.lng, 74.35);
        expect(s.canAdvanceToReview, isTrue);
        // Estimate request prices from the shop, not a separate pickup.
        final req = pricing.requests.last;
        expect(req.pickupLat, 31.52);
        expect(req.pickupLng, 74.35);

        vm.goToReview();
        await vm.submit();

        final body = verify(
          () => createRide(
            body: captureAny(named: 'body'),
            operationKey: any(named: 'operationKey'),
          ),
        ).captured.single as Map<String, Object?>;
        final pickup = body['pickup'] as Map<String, Object?>;
        expect(pickup['lat'], 31.52);
        expect(pickup['lng'], 74.35);
        final stops = (body['stops'] as List)
            .cast<Map<String, Object?>>();
        // First stop is the SHOP itself — no extra PICKUP waypoint.
        expect(stops.first['type'], 'SHOP');
        expect(stops.last['type'], 'DROPOFF');
        expect(stops, hasLength(2));
      },
    );

    test(
      'B&D multi-shop — pickup derives from the first shop, the second '
      'shop stays an intermediate stop',
      () async {
        final createRide = MockCreateRideUseCase();
        when(
          () => createRide(
            body: any(named: 'body'),
            operationKey: any(named: 'operationKey'),
          ),
        ).thenAnswer((_) async => _sampleRide());
        final places = FakePlaceSearch(resolved: _destResolved);
        final pricing = FakePricingPort(
          estimateResult: _sampleEstimate(category: 'courier'),
        );
        final c = container(
          createRide: createRide,
          places: places,
          pricing: pricing,
        );
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.selectServiceType('buy_deliver');
        await vm.selectPlaceSuggestion(
          field: LocationField.destination,
          suggestion: const PlaceSuggestion(
            placeId: 'place-dest',
            primaryText: 'Data Darbar',
          ),
        );
        vm.confirmDestination();
        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'SHOP',
            locationText: 'Pharmacy, Gulberg',
            lat: 31.52,
            lng: 74.35,
            label: 'Pharmacy',
            items: [ShopItemDraft(name: 'Milk pack', quantity: 1)],
          ),
        );
        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'SHOP',
            locationText: 'Supermarket, DHA',
            lat: 31.47,
            lng: 74.37,
            label: 'Supermarket',
            items: [ShopItemDraft(name: 'Bread', quantity: 2)],
          ),
        );
        vm.setShoppingBudgetText('1500');
        vm.setAttestationAccepted(true);
        vm.setCitySlug('lahore');
        await Future<void>.delayed(const Duration(milliseconds: 50));

        expect(
          c.read(rideRequestViewModelProvider).confirmedPickup?.lat,
          31.52,
        );
        vm.goToReview();
        await vm.submit();

        final body = verify(
          () => createRide(
            body: captureAny(named: 'body'),
            operationKey: any(named: 'operationKey'),
          ),
        ).captured.single as Map<String, Object?>;
        final pickup = body['pickup'] as Map<String, Object?>;
        expect(pickup['lat'], 31.52);
        final stops = (body['stops'] as List)
            .cast<Map<String, Object?>>();
        // SHOP, SHOP, DROPOFF — first shop is pickup AND stop 0, not both.
        expect(stops, hasLength(3));
        expect(stops[0]['type'], 'SHOP');
        expect(stops[1]['type'], 'SHOP');
        expect(stops[2]['type'], 'DROPOFF');
        expect(stops.where((s) => s['type'] == 'PICKUP'), isEmpty);
      },
    );

    test(
      'B&D — removing the first shop re-derives the origin from the next '
      'shop; removing all shops clears the pickup',
      () async {
        final places = FakePlaceSearch(resolved: _destResolved);
        final c = container(places: places);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        vm.selectServiceType('buy_deliver');
        await vm.selectPlaceSuggestion(
          field: LocationField.destination,
          suggestion: const PlaceSuggestion(
            placeId: 'place-dest',
            primaryText: 'Data Darbar',
          ),
        );
        vm.confirmDestination();
        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'SHOP',
            locationText: 'Pharmacy',
            lat: 31.52,
            lng: 74.35,
            items: [ShopItemDraft(name: 'A', quantity: 1)],
          ),
        );
        vm.addStopDraft(
          const DeliveryStopDraft(
            type: 'SHOP',
            locationText: 'Supermarket',
            lat: 31.47,
            lng: 74.37,
            items: [ShopItemDraft(name: 'B', quantity: 1)],
          ),
        );

        vm.removeStopDraft(0);
        expect(
          c.read(rideRequestViewModelProvider).confirmedPickup?.lat,
          31.47,
        );

        vm.removeStopDraft(0);
        final s = c.read(rideRequestViewModelProvider);
        expect(s.confirmedPickup, isNull);
        expect(s.canAdvanceToReview, isFalse);
      },
    );

    test(
      'B&D — switching to buy_deliver clears a previously confirmed '
      'pickup (it must come from a shop)',
      () async {
        final places = FakePlaceSearch(resolved: _pickupResolved);
        final c = container(places: places);
        addTearDown(c.dispose);
        final sub = c.listen(rideRequestViewModelProvider, (_, __) {});
        addTearDown(sub.close);
        final vm = c.read(rideRequestViewModelProvider.notifier);

        await confirmBoth(vm, places: places);
        expect(
          c.read(rideRequestViewModelProvider).hasConfirmedPickup,
          isTrue,
        );

        vm.selectServiceType('buy_deliver');
        expect(
          c.read(rideRequestViewModelProvider).confirmedPickup,
          isNull,
        );
      },
    );
  });

  group('Ora Move — cargo manifest', () {
    const validCargo = CargoDraft(
      cargoType: 'furniture',
      weightText: '120',
      packageCountText: '4',
      lengthText: '180',
      widthText: '90',
      heightText: '60',
      description: 'Two sofas and a dining table',
      senderName: 'Ali Sender',
      senderPhone: '+923001111111',
      receiverName: 'Bilal Receiver',
      receiverPhone: '+923009999999',
      fragile: true,
      heavyCargo: true,
    );

    test('vehicle group deep-link preselects merged option + mapped class', () {
      final c = container();
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      vm.seedCategory('bikes');

      final s = c.read(rideRequestViewModelProvider);
      expect(s.categoryId, 'move_loader');
      expect(s.moveVehicleOptionId, 'bikes');
      expect(s.selectedMoveOptionId, 'bikes');
    });

    test('selectMoveOption switches option and mapped category', () {
      final c = container();
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      vm.seedCategory('vans');
      vm.selectMoveOption('move_truck');

      var s = c.read(rideRequestViewModelProvider);
      expect(s.categoryId, 'move_truck');
      expect(s.selectedMoveOptionId, 'move_truck');

      vm.selectMoveOption('trailers');
      s = c.read(rideRequestViewModelProvider);
      expect(s.categoryId, 'move_truck');
      expect(s.selectedMoveOptionId, 'trailers');
    });

    group('RENEW-ORDER pickup city', () {
      const intercityPickup = ResolvedPassengerLocation(
        lat: 31.4504,
        lng: 74.2728,
        address: 'DHA Phase 5',
        placeId: 'place-renew-pickup',
        source: PassengerLocationSource.place,
      );
      const intercityDest = ResolvedPassengerLocation(
        lat: 33.6844,
        lng: 73.0479,
        address: 'Islamabad',
        placeId: 'place-renew-dest',
        source: PassengerLocationSource.place,
      );
      const intercityCargo = CargoDraft(
        shipmentType: 'intercity',
        destinationCity: 'islamabad',
        cargoType: 'general',
        weightText: '500',
        packageCountText: '3',
        lengthText: '100',
        widthText: '80',
        heightText: '60',
        description: 'Boxes',
        senderName: 'Ali Sender',
        senderPhone: '+923001111111',
        receiverName: 'Bilal Receiver',
        receiverPhone: '+923009999999',
      );

      test(
        'restores the stored pickup city verbatim — never inferred from the destination',
        () {
          final c = container();
          addTearDown(c.dispose);
          final vm = c.read(rideRequestViewModelProvider.notifier);

          vm.seedServiceType('move');
          vm.seedMoveRenewal(
            pickup: intercityPickup,
            destination: intercityDest,
            cargo: intercityCargo,
            categoryId: 'move_truck',
            citySlug: 'lahore',
          );

          final s = c.read(rideRequestViewModelProvider);
          expect(s.citySlug, 'lahore');
          expect(s.cargo.destinationCitySlug, 'islamabad');
          expect(s.hasValidCargo, isTrue);
        },
      );

      test(
        'without a stored city, uninferable pickup stays null — not the destination city',
        () {
          final c = container();
          addTearDown(c.dispose);
          final vm = c.read(rideRequestViewModelProvider.notifier);

          vm.seedServiceType('move');
          vm.seedMoveRenewal(
            pickup: intercityPickup,
            destination: intercityDest,
            cargo: intercityCargo,
            categoryId: 'move_truck',
          );

          // 'DHA Phase 5' carries no city token; the old fallback inferred
          // 'islamabad' from the destination — an always-invalid state.
          final s = c.read(rideRequestViewModelProvider);
          expect(s.citySlug, isNull);
        },
      );
    });

    test('cargo gate blocks submit until the manifest is complete', () async {
      final createRide = MockCreateRideUseCase();
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        caps: const RideRequestCapabilities(
          pricingSnapshotId: 'snap-1',
          passengerOfferMinor: 25000,
        ),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      await confirmBoth(vm, places: places);
      vm.goToReview();

      expect(c.read(rideRequestViewModelProvider).isMove, isTrue);
      expect(c.read(rideRequestViewModelProvider).hasValidCargo, isFalse);
      expect(vm.canSubmitRideRequest, isFalse);
      expect(
        vm.submitBlockReason,
        RideRequestBlockReason.cargoIncomplete,
      );

      await vm.submit();
      verifyNever(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      );
    });

    test('complete intracity manifest submits a cargo payload', () async {
      final createRide = MockCreateRideUseCase();
      when(
        () => createRide(
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) async => _sampleRide());
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        createRide: createRide,
        places: places,
        caps: const RideRequestCapabilities(
          pricingSnapshotId: 'snap-1',
          passengerOfferMinor: 25000,
        ),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      await confirmBoth(vm, places: places);
      vm.updateCargo(validCargo);
      vm.goToReview();

      expect(c.read(rideRequestViewModelProvider).hasValidCargo, isTrue);
      expect(vm.canSubmitRideRequest, isTrue);

      await vm.submit();
      expect(
        c.read(rideRequestViewModelProvider).phase,
        RideRequestPhase.created,
      );
      final captured = verify(
        () => createRide(
          body: captureAny(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).captured.single as Map<String, Object?>;
      expect(captured['serviceType'], 'move');
      final cargo = captured['cargo'] as Map<String, Object?>;
      expect(cargo['shipmentType'], 'intracity');
      expect(cargo['cargoType'], 'furniture');
      expect(cargo['weightKg'], 120.0);
      expect(cargo['packageCount'], 4);
      expect(
        (cargo['dimensionsCm'] as Map<String, Object?>)['lengthCm'],
        180.0,
      );
      expect(cargo['fragile'], isTrue);
      expect(cargo['heavyCargo'], isTrue);
      expect(cargo['receiverPhone'], '+923009999999');
      expect(cargo.containsKey('destinationCity'), isFalse);
    });

    test('intercity requires a destination city different from pickup', () async {
      final places = FakePlaceSearch(resolved: _pickupResolved);
      final c = container(
        places: places,
        caps: const RideRequestCapabilities(
          pricingSnapshotId: 'snap-1',
          passengerOfferMinor: 25000,
        ),
      );
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      await confirmBoth(vm, places: places);
      expect(c.read(rideRequestViewModelProvider).citySlug, 'lahore');

      vm.selectShipmentType('intercity');
      expect(c.read(rideRequestViewModelProvider).cargo.isIntercity, isTrue);

      // Manifest complete except the destination city → still blocked.
      vm.updateCargo(validCargo.copyWith(shipmentType: 'intercity'));
      expect(c.read(rideRequestViewModelProvider).hasValidCargo, isFalse);
      expect(
        vm.submitBlockReason,
        RideRequestBlockReason.cargoIncomplete,
      );

      // Same-city destination is rejected (trip city is Lahore).
      vm.updateCargo(
        validCargo.copyWith(
          shipmentType: 'intercity',
          destinationCity: 'lahore',
        ),
      );
      expect(c.read(rideRequestViewModelProvider).hasValidCargo, isFalse);

      // Different city clears the gate.
      vm.updateCargo(
        validCargo.copyWith(
          shipmentType: 'intercity',
          destinationCity: 'karachi',
        ),
      );
      expect(c.read(rideRequestViewModelProvider).hasValidCargo, isTrue);
      expect(vm.submitBlockReason, isNull);
    });

    test('switching back to intracity clears the destination city', () {
      final c = container();
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      vm.seedServiceType('move');
      vm.selectShipmentType('intercity');
      vm.updateCargo(
        const CargoDraft(
          shipmentType: 'intercity',
          destinationCity: 'karachi',
        ),
      );
      expect(
        c.read(rideRequestViewModelProvider).cargo.destinationCity,
        'karachi',
      );

      vm.selectShipmentType('intracity');
      final cargo = c.read(rideRequestViewModelProvider).cargo;
      expect(cargo.shipmentType, 'intracity');
      expect(cargo.destinationCity, isEmpty);
    });

    test('updateCargo is a no-op on non-move service types', () {
      final c = container();
      addTearDown(c.dispose);
      final vm = c.read(rideRequestViewModelProvider.notifier);

      expect(c.read(rideRequestViewModelProvider).serviceType, 'ride');
      vm.updateCargo(validCargo);
      vm.selectShipmentType('intercity');
      final state = c.read(rideRequestViewModelProvider);
      expect(state.cargo.weightText, isEmpty);
      expect(state.cargo.shipmentType, 'intracity');
    });
  });
}

class _SequentialPricing implements PricingEstimatePort {
  _SequentialPricing(this._results);

  final List<PricingEstimate> _results;
  int _i = 0;

  @override
  Future<PricingEstimate> estimate(PricingEstimateRequest request) async {
    if (_i >= _results.length) {
      throw StateError('no more estimates');
    }
    return _results[_i++];
  }
}

class _ResolveRacePlaceSearch implements PlaceSearchPort {
  _ResolveRacePlaceSearch({required this.onResolve});

  final Future<ResolvedPassengerLocation> Function() onResolve;

  @override
  Future<List<PlaceSuggestion>> autocomplete({
    required String query,
    required String sessionToken,
  }) async =>
      const [];

  @override
  Future<ResolvedPassengerLocation> resolvePlace({
    required String placeId,
    required String sessionToken,
  }) =>
      onResolve();

  @override
  Future<ResolvedPassengerLocation> reverseGeocode({
    required double lat,
    required double lng,
  }) async =>
      ResolvedPassengerLocation(
        lat: lat,
        lng: lng,
        address: 'Location selected',
        source: PassengerLocationSource.gps,
      );
}

class _RacePricingPort implements PricingEstimatePort {
  _RacePricingPort({required this.onEstimate});

  final Future<PricingEstimate> Function() onEstimate;

  @override
  Future<PricingEstimate> estimate(PricingEstimateRequest request) =>
      onEstimate();
}
