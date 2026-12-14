import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/app/di/providers.dart';
import 'package:ora/app/theme/theme.dart';
import 'package:ora/features/marketplace/catalogue/catalogue_models.dart';
import 'package:ora/features/marketplace/catalogue/catalogue_provider.dart';
import 'package:ora/features/marketplace/logistics/presentation/views/logistics_request_view.dart';
import 'package:ora/features/ride/domain/models/resolved_passenger_location.dart';
import 'package:ora/features/ride/domain/ports/device_location_port.dart';
import 'package:ora/features/ride/domain/ports/place_search_port.dart';
import 'package:ora/features/ride/domain/ports/pricing_estimate_port.dart';
import 'package:ora/features/ride/presentation/view_models/ride_request_view_model.dart';

class _PlaceSearch implements PlaceSearchPort {
  @override
  Future<List<PlaceSuggestion>> autocomplete({
    required String query,
    required String sessionToken,
  }) async => const [];

  @override
  Future<ResolvedPassengerLocation> resolvePlace({
    required String placeId,
    required String sessionToken,
  }) async => const ResolvedPassengerLocation(
    lat: 31.5,
    lng: 74.3,
    address: 'Lahore',
    placeId: 'p1',
    source: PassengerLocationSource.place,
  );

  @override
  Future<ResolvedPassengerLocation> reverseGeocode({
    required double lat,
    required double lng,
  }) async => ResolvedPassengerLocation(
    lat: lat,
    lng: lng,
    address: 'Lahore',
    source: PassengerLocationSource.gps,
  );
}

class _DeviceLocation implements DeviceLocationPort {
  @override
  Future<ResolvedPassengerLocation> getCurrentLocation() async =>
      const ResolvedPassengerLocation(
        lat: 31.46,
        lng: 74.26,
        source: PassengerLocationSource.gps,
      );
}

class _PricingFail implements PricingEstimatePort {
  @override
  Future<PricingEstimate> estimate(PricingEstimateRequest request) async {
    throw const PricingClientException(
      PricingFailureKind.pricingUnavailable,
      'unavailable',
    );
  }
}

Future<MarketplaceCatalogue> _loadCatalogue() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  final source = await rootBundle.loadString(
    'assets/marketplace/catalogue_v1.json',
  );
  return MarketplaceCatalogue.fromJson(
    jsonDecode(source) as Map<String, dynamic>,
  );
}

void main() {
  late MarketplaceCatalogue catalogue;
  setUpAll(() async {
    catalogue = await _loadCatalogue();
  });

  testWidgets(
    'logistics deep-link seeds the tapped vehicle group as selected',
    (tester) async {
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = const Size(720, 1520);
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            placeSearchPortProvider.overrideWithValue(_PlaceSearch()),
            deviceLocationPortProvider.overrideWithValue(_DeviceLocation()),
            pricingEstimatePortProvider.overrideWithValue(_PricingFail()),
            catalogueProvider.overrideWith((ref) async => catalogue),
          ],
          child: MaterialApp(
            theme: OraTheme.dark(),
            home: const LogisticsRequestView(
              initialServiceType: 'move',
              initialCategoryId: 'trucks',
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      final element = tester.element(find.byType(LogisticsRequestView));
      final container = ProviderScope.containerOf(element);
      final state = container.read(rideRequestViewModelProvider);

      expect(state.serviceType, 'move');
      expect(state.categoryId, 'move_truck');
      expect(state.selectedMoveOptionId, 'trucks');
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'vehicle type shows only the externally selected option',
    (tester) async {
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = const Size(720, 1520);
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            placeSearchPortProvider.overrideWithValue(_PlaceSearch()),
            deviceLocationPortProvider.overrideWithValue(_DeviceLocation()),
            pricingEstimatePortProvider.overrideWithValue(_PricingFail()),
            catalogueProvider.overrideWith((ref) async => catalogue),
          ],
          child: MaterialApp(
            theme: OraTheme.dark(),
            home: const LogisticsRequestView(
              initialServiceType: 'move',
              initialCategoryId: 'vans',
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      final element = tester.element(find.byType(LogisticsRequestView));
      final container = ProviderScope.containerOf(element);
      expect(
        container.read(rideRequestViewModelProvider).selectedMoveOptionId,
        'vans',
      );

      // The form displays exactly one vehicle row — the option chosen on
      // the Logistics screen; every other option must be absent.
      await tester.scrollUntilVisible(
        find.text('Vehicle type'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Vans & Mini Trucks'), findsOneWidget);
      for (final name in [
        'Loader',
        'Truck',
        'Bikes & Two-Wheelers',
        'Three-Wheeler',
        'Pickups & Light Commercial',
        'Medium & Heavy Trucks',
        'Trailers & Container Transport',
        'Specialized Vehicles & Machinery',
        'Air, Rail & Sea Freight',
      ]) {
        expect(find.text(name), findsNothing, reason: '$name must not render');
      }
      expect(tester.takeException(), isNull);
    },
  );
}
