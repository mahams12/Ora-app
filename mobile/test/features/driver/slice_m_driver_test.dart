import 'dart:async';
import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:ora/app/di/providers.dart';
import 'package:ora/app/router/route_guards.dart';
import 'package:ora/app/router/routes.dart';
import 'package:ora/core/errors/app_failure.dart';
import 'package:ora/core/errors/failure_mapper.dart';
import 'package:ora/features/auth/domain/entities/user_profile.dart';
import 'package:ora/features/auth/presentation/view_models/auth_state_notifier.dart';
import 'package:ora/features/auth/presentation/view_models/auth_view_model.dart';
import 'package:ora/features/auth/presentation/view_models/auth_view_state.dart';
import 'package:ora/features/auth/presentation/view_models/session_user_profile.dart';
import 'package:ora/features/driver/presentation/open_ride_display.dart';
import 'package:ora/features/driver/presentation/view_models/driver_assigned_rides_view_model.dart';
import 'package:ora/features/driver/presentation/view_models/driver_open_rides_view_model.dart';
import 'package:ora/features/driver/presentation/location/driver_current_position.dart';
import 'package:ora/features/driver/presentation/views/driver_open_rides_view.dart';
import 'package:ora/features/driver/presentation/widgets/driver_request_card.dart';
import 'package:ora/features/driver/presentation/widgets/driver_ui_kit.dart';
import 'package:ora/features/ride/domain/entities/ride.dart';
import 'package:ora/features/ride/domain/use_cases/ride_use_cases.dart';
import 'package:ora/features/ride/presentation/offers/offer_display.dart';

import '../../helpers/in_memory_idempotency_nonce_store.dart';

class MockListOpenRidesUseCase extends Mock implements ListOpenRidesUseCase {}

class MockListRidesUseCase extends Mock implements ListRidesUseCase {}

class MockCreateOfferUseCase extends Mock implements CreateOfferUseCase {}

class _PassthroughFailureMapper extends FailureMapper {
  const _PassthroughFailureMapper();

  @override
  AppFailure fromException(Object error, [StackTrace? stackTrace]) {
    if (error is AppFailure) return error;
    return AppFailure.unknown(message: error.toString());
  }
}

class _FixedAuthStateNotifier extends AuthStateNotifier {
  _FixedAuthStateNotifier(this._status);

  final AuthStatus _status;

  @override
  AuthStatus build() => _status;
}

class _FixedAuthViewModel extends AuthViewModel {
  _FixedAuthViewModel(this._flow);

  final AuthFlowState _flow;

  @override
  AuthFlowState build() => _flow;
}

OpenRide _openRide({
  String id = 'open-1',
  String state = 'SEARCHING',
  int requestVersion = 1,
  int passengerOfferMinor = 25000,
  double? distanceKm = 5.2,
  int? estimatedDurationMin = 12,
  String? pickupAddress = 'Pickup A',
  String? destAddress = 'Dest B',
  String? passengerDisplayName,
  String? passengerPhotoUrl,
  double? passengerRatingAverage,
  int? passengerRatingCount,
}) {
  return OpenRide(
    rideId: id,
    state: state,
    requestVersion: requestVersion,
    category: 'economy',
    serviceType: 'ride',
    pickup: LatLngPoint(lat: 24.86, lng: 67.0, address: pickupAddress),
    destination: LatLngPoint(lat: 24.9, lng: 67.1, address: destAddress),
    recommendedFareMinor: 25000,
    passengerOfferMinor: passengerOfferMinor,
    paymentMethod: 'CASH',
    passengerCount: 1,
    distanceKm: distanceKm,
    estimatedDurationMin: estimatedDurationMin,
    expiresAt: '2099-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    passengerDisplayName: passengerDisplayName,
    passengerPhotoUrl: passengerPhotoUrl,
    passengerRatingAverage: passengerRatingAverage,
    passengerRatingCount: passengerRatingCount,
  );
}

RideOffer _offer({
  String rideId = 'open-1',
  String offerId = 'offer-1',
  int amountMinor = 25000,
}) {
  return RideOffer(
    offerId: offerId,
    rideId: rideId,
    driverId: 'driver-1',
    amountMinor: amountMinor,
    currency: 'PKR',
    type: 'DRIVER_COUNTEROFFER',
    status: 'PENDING',
    requestVersion: 1,
    expiresAt: '2099-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
  );
}

Future<void> _pumpDriverOpenRidesView(
  WidgetTester tester, {
  required MockListOpenRidesUseCase listOpen,
  MockCreateOfferUseCase? createOffer,
}) async {
  // Compact marketplace cards — phone surface keeps Accept hittable.
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        listOpenRidesUseCaseProvider.overrideWithValue(listOpen),
        createOfferUseCaseProvider.overrideWithValue(
          createOffer ?? MockCreateOfferUseCase(),
        ),
        idempotencyNonceStoreProvider.overrideWithValue(
          InMemoryIdempotencyNonceStore(),
        ),
        failureMapperProvider.overrideWithValue(
          const _PassthroughFailureMapper(),
        ),
        // The offer sheet embeds RideMapPreview — disable live maps so
        // pumpAndSettle isn't held by the MapLibre style fetch.
        activeRideMapsEnabledProvider.overrideWithValue(false),
      ],
      child: const MaterialApp(
        home: Scaffold(body: DriverOpenRidesView(active: true)),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _tapRequestCard(WidgetTester tester, {Finder? finder}) async {
  final target = finder ?? find.byType(DriverRequestCard).first;
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
}

Ride _assignedRide({String id = 'assigned-1'}) {
  return Ride(
    rideId: id,
    passengerId: 'p1',
    assignedDriverId: 'driver-1',
    state: 'DRIVER_ASSIGNED',
    version: 2,
    requestVersion: 1,
    category: 'economy',
    serviceType: 'ride',
    pickup: const LatLngPoint(lat: 24.8, lng: 67.0, address: 'A'),
    destination: const LatLngPoint(lat: 24.9, lng: 67.1, address: 'B'),
    pricingSnapshotId: 'snap-1',
    recommendedFareMinor: 20000,
    passengerOfferMinor: 20000,
    paymentMethod: 'CASH',
    passengerCount: 1,
    expiresAt: '2099-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  );
}

void main() {
  setUpAll(() {
    registerFallbackValue(<String, Object?>{});
  });

  group('open ride display honesty', () {
    test('open-ride fares use canonical PKR formatter (verified Ora contract)',
        () {
      expect(oraRideMoneyCurrencyCode, 'PKR');
      expect(formatOpenRideFareMinor(25000), 'Rs 250');
      expect(formatOpenRideFareMinor(25050), 'Rs 250.50');
      // Same path as offer cards — not a bespoke ÷100 string.
      expect(
        formatOpenRideFareMinor(25000),
        formatOfferAmountMinor(25000, oraRideMoneyCurrencyCode),
      );
    });

    test('does not invent a non-contract currency code', () {
      expect(oraRideMoneyCurrencyCode, isNot(equals('USD')));
      expect(formatOpenRideFareMinor(100), startsWith('Rs '));
    });

    test('omits distance/duration when null — no local fabrication', () {
      expect(formatOpenRideDistanceKm(null), isNull);
      expect(formatOpenRideDurationMin(null), isNull);
      expect(formatOpenRideDistanceKm(5), '5 km (server)');
    });

    test('location falls back without coords or invented place names', () {
      const point = LatLngPoint(lat: 24.86, lng: 67.0);
      final label = openRideLocationLabel(point, fallback: 'Pickup');
      expect(label, 'Pickup');
      expect(label, isNot(contains('24.86')));
      expect(label.toLowerCase(), isNot(contains('karachi')));

      const gpsLegacy = LatLngPoint(
        lat: 31.46,
        lng: 74.26,
        address: 'Current location',
      );
      expect(
        openRideLocationLabel(gpsLegacy, fallback: 'Location selected'),
        'Location selected',
      );
    });

    test('offer sheet rupees field text and parse round-trip PKR', () {
      expect(openRideOfferRupeesFieldText(31000), '310');
      expect(formatOpenRideFareMinor(31000), 'Rs 310');
      expect(parseOpenRideOfferRupeesToMinor('310'), 31000);
      expect(parseOpenRideOfferRupeesToMinor('350'), 35000);
      expect(parseOpenRideOfferRupeesToMinor(''), isNull);
      expect(parseOpenRideOfferRupeesToMinor('0'), isNull);
      expect(parseOpenRideOfferRupeesToMinor('abc'), isNull);
    });
  });

  group('approved-driver discovery gate', () {
    Future<String> resolve(
      WidgetTester tester, {
      required String requested,
      UserProfile? profile,
    }) async {
      final container = ProviderContainer(
        overrides: [
          authStateNotifierProvider.overrideWith(
            () => _FixedAuthStateNotifier(AuthStatus.authenticatedReady),
          ),
          authViewModelProvider.overrideWith(
            () => _FixedAuthViewModel(const AuthFlowIdle()),
          ),
        ],
      );
      addTearDown(container.dispose);
      container.read(sessionUserProfileProvider.notifier).setProfile(profile);

      final localRouterProvider = Provider<GoRouter>((ref) {
        final guard = AuthRouteGuard(ref);
        return GoRouter(
          initialLocation: requested,
          redirect: (context, state) => guard.redirect(state),
          routes: [
            for (final path in <String>[
              AppRoutes.splash,
              AppRoutes.home,
              AppRoutes.driverHome,
              AppRoutes.driverRides,
              AppRoutes.driverRide,
              AppRoutes.driverWallet,
            ])
              GoRoute(
                path: path,
                builder: (context, state) => const SizedBox.shrink(),
              ),
          ],
        );
      });

      final router = container.read(localRouterProvider);
      addTearDown(router.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      return router.routerDelegate.currentConfiguration.uri.path;
    }

    testWidgets('approved driver can access /driver', (tester) async {
      expect(
        await resolve(
          tester,
          requested: AppRoutes.driverHome,
          profile: const UserProfile(
            uid: 'd1',
            phoneNumber: '+92',
            role: 'driver',
            driverStatus: 'approved',
            profileComplete: true,
          ),
        ),
        AppRoutes.driverHome,
      );
    });

    testWidgets('non-approved driver blocked from /driver', (tester) async {
      expect(
        await resolve(
          tester,
          requested: AppRoutes.driverHome,
          profile: const UserProfile(
            uid: 'd1',
            phoneNumber: '+92',
            role: 'driver',
            driverStatus: 'pending',
            profileComplete: true,
          ),
        ),
        AppRoutes.home,
      );
    });

    testWidgets('passenger blocked from /driver', (tester) async {
      expect(
        await resolve(
          tester,
          requested: AppRoutes.driverHome,
          profile: const UserProfile(
            uid: 'p1',
            phoneNumber: '+92',
            role: 'passenger',
            driverStatus: 'none',
            profileComplete: true,
          ),
        ),
        AppRoutes.home,
      );
    });
  });

  group('DriverOpenRidesViewModel', () {
    late MockListOpenRidesUseCase listOpen;
    late MockCreateOfferUseCase createOffer;
    late InMemoryIdempotencyNonceStore nonceStore;

    ProviderContainer container() {
      return ProviderContainer(
        overrides: [
          listOpenRidesUseCaseProvider.overrideWithValue(listOpen),
          createOfferUseCaseProvider.overrideWithValue(createOffer),
          idempotencyNonceStoreProvider.overrideWithValue(nonceStore),
          failureMapperProvider.overrideWithValue(
            const _PassthroughFailureMapper(),
          ),
        ],
      );
    }

    setUp(() {
      listOpen = MockListOpenRidesUseCase();
      createOffer = MockCreateOfferUseCase();
      nonceStore = InMemoryIdempotencyNonceStore();
    });

    test('first page loads via use case path', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();

      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.phase, DriverOpenRidesPhase.ready);
      expect(state.rides.single.rideId, 'open-1');
      expect(state.rides.single.requestVersion, 1);
      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: null,
          category: null,
        ),
      ).called(1);
    });

    test('maps DTO fields without prohibited passenger identity', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(requestVersion: 3)],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      await c.read(driverOpenRidesViewModelProvider.notifier).loadInitial();
      final ride = c.read(driverOpenRidesViewModelProvider).rides.single;
      expect(ride.requestVersion, 3);
      expect(ride.passengerOfferMinor, 25000);
      // OpenRide has no passengerId field — compile-time + runtime shape check.
      expect(ride.toString(), isNot(contains('passengerId')));
    });

    test('Decline dismisses locally only; refresh restores server list',
        () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [
            _openRide(id: 'open-a'),
            _openRide(id: 'open-b', pickupAddress: 'Pickup B'),
          ],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      expect(c.read(driverOpenRidesViewModelProvider).rides, hasLength(2));

      vm.dismissRideLocally('open-a');
      var state = c.read(driverOpenRidesViewModelProvider);
      expect(state.rides.map((r) => r.rideId), ['open-b']);
      expect(state.offerInfoMessage, isNull);

      await vm.refresh();
      state = c.read(driverOpenRidesViewModelProvider);
      expect(state.rides.map((r) => r.rideId).toSet(), {'open-a', 'open-b'});
      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: null,
          category: null,
        ),
      ).called(2);
    });

    test('empty state', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => const OpenRideListPage(rides: [], nextCursor: null),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      await c.read(driverOpenRidesViewModelProvider.notifier).loadInitial();
      expect(
        c.read(driverOpenRidesViewModelProvider).phase,
        DriverOpenRidesPhase.empty,
      );
    });

    test('error state', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenThrow(const AppFailure.network(message: 'offline'));

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      await c.read(driverOpenRidesViewModelProvider.notifier).loadInitial();
      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.phase, DriverOpenRidesPhase.fatalError);
      expect(state.errorMessage, 'offline');
    });

    test('refresh resets cursor and reloads first page', () async {
      var calls = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((invocation) async {
        calls += 1;
        final cursor = invocation.namedArguments[#cursor] as String?;
        if (calls == 1) {
          return OpenRideListPage(
            rides: [_openRide(id: 'a')],
            nextCursor: 'cursor-1',
          );
        }
        expect(cursor, isNull);
        return OpenRideListPage(
          rides: [_openRide(id: 'b')],
          nextCursor: null,
        );
      });

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      expect(c.read(driverOpenRidesViewModelProvider).hasMore, isTrue);
      await vm.refresh();
      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.rides.single.rideId, 'b');
      expect(state.nextCursor, isNull);
    });

    test('cursor pagination appends without duplicates', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: null,
          serviceType: null,
          category: null,
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(id: 'a'), _openRide(id: 'b')],
          nextCursor: 'c1',
        ),
      );
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: 'c1',
          serviceType: null,
          category: null,
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(id: 'b'), _openRide(id: 'c')],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.loadMore();
      final ids =
          c.read(driverOpenRidesViewModelProvider).rides.map((r) => r.rideId);
      expect(ids.toList(), ['a', 'b', 'c']);
    });

    test('duplicate pagination request prevented', () async {
      final gate = Completer<OpenRideListPage>();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: null,
          serviceType: null,
          category: null,
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(id: 'a')],
          nextCursor: 'c1',
        ),
      );
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: 'c1',
          serviceType: null,
          category: null,
        ),
      ).thenAnswer((_) => gate.future);

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      final first = vm.loadMore();
      final second = vm.loadMore();
      gate.complete(
        OpenRideListPage(rides: [_openRide(id: 'b')], nextCursor: null),
      );
      await Future.wait([first, second]);
      verify(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: 'c1',
          serviceType: null,
          category: null,
        ),
      ).called(1);
    });

    test('offer uses rideId + requestVersion; duplicate submit blocked',
        () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(id: 'open-9', requestVersion: 7)],
          nextCursor: null,
        ),
      );
      final gate = Completer<RideOffer>();
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) => gate.future);

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      final ride = c.read(driverOpenRidesViewModelProvider).rides.single;

      final first = vm.submitOffer(
        ride: ride,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      final second = vm.submitOffer(
        ride: ride,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 27000,
      );
      gate.complete(_offer(rideId: 'open-9', amountMinor: 26000));
      await Future.wait([first, second]);

      final captured = verify(
        () => createOffer(
          rideId: 'open-9',
          body: captureAny(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).captured;
      expect(captured, hasLength(1));
      final body = captured.single as Map<String, Object?>;
      expect(body['expectedRequestVersion'], 7);
      expect(body['type'], 'DRIVER_COUNTEROFFER');
      expect(body['amountMinor'], 26000);

      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.lastCreatedOffer?.offerId, 'offer-1');
      expect(state.offerInfoMessage, isNotNull);
    });

    test('successful offer message uses server offer currency formatter',
        () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer(
        (_) async => _offer(amountMinor: 26000),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      final msg = c.read(driverOpenRidesViewModelProvider).offerInfoMessage!;
      expect(msg, contains(formatOfferAmountMinor(26000, 'PKR')));
      expect(msg, isNot(contains('26000 minor')));
    });

    test('PASSENGER_PRICE_ACCEPTED path', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) async => _offer());

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'PASSENGER_PRICE_ACCEPTED',
        amountMinor: 25000,
      );
      final body = verify(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: captureAny(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).captured.single as Map<String, Object?>;
      expect(body['type'], 'PASSENGER_PRICE_ACCEPTED');
    });

    test('ALREADY_ASSIGNED removes item and refreshes', () async {
      var calls = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((_) async {
        calls += 1;
        if (calls == 1) {
          return OpenRideListPage(
            rides: [_openRide(id: 'gone')],
            nextCursor: null,
          );
        }
        return const OpenRideListPage(rides: [], nextCursor: null);
      });
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenThrow(
        const AppFailure.conflict(
          message: 'assigned',
          code: 'ALREADY_ASSIGNED',
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      await Future<void>.delayed(Duration.zero);
      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.rides.where((r) => r.rideId == 'gone'), isEmpty);
      expect(state.offerErrorMessage, contains('no longer available'));
    });

    test('STATE_CONFLICT handled as unavailable', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenThrow(
        const AppFailure.conflict(
          message: 'expired',
          code: 'STATE_CONFLICT',
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      expect(
        c.read(driverOpenRidesViewModelProvider).offerErrorMessage,
        contains('no longer available'),
      );
    });

    test('VERSION_CONFLICT handled as unavailable', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenThrow(
        const AppFailure.conflict(
          message: 'version',
          code: 'VERSION_CONFLICT',
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      expect(
        c.read(driverOpenRidesViewModelProvider).offerErrorMessage,
        contains('no longer available'),
      );
    });

    test('OFFER_STALE / validation prompts refresh', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenThrow(
        const AppFailure.validation(message: 'Offer requestVersion mismatch'),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.submitOffer(
        ride: c.read(driverOpenRidesViewModelProvider).rides.single,
        type: 'DRIVER_COUNTEROFFER',
        amountMinor: 26000,
      );
      final msg = c.read(driverOpenRidesViewModelProvider).offerErrorMessage!;
      expect(msg, contains('refresh'));
      expect(
        c.read(driverOpenRidesViewModelProvider).rides,
        isNotEmpty,
      );
    });

    test('dispose-safe: superseded load is ignored', () async {
      final slow = Completer<OpenRideListPage>();
      var call = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((_) async {
        call += 1;
        if (call == 1) return slow.future;
        return OpenRideListPage(
          rides: [_openRide(id: 'fresh')],
          nextCursor: null,
        );
      });

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      final first = vm.loadInitial();
      await vm.loadInitial();
      slow.complete(
        OpenRideListPage(rides: [_openRide(id: 'stale')], nextCursor: null),
      );
      await first;
      expect(
        c.read(driverOpenRidesViewModelProvider).rides.single.rideId,
        'fresh',
      );
    });

    test('setServiceTypeFilter refetches with the filter as a query param',
        () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide()],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.setServiceTypeFilter('intercity');

      final state = c.read(driverOpenRidesViewModelProvider);
      expect(state.serviceTypeFilter, 'intercity');
      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: 'intercity',
          category: null,
        ),
      ).called(1);
    });

    test('setCategoryFilter refetches; clearFilters resets both', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide()],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.setCategoryFilter('executive');
      await vm.setServiceTypeFilter('ride');

      var state = c.read(driverOpenRidesViewModelProvider);
      expect(state.categoryFilter, 'executive');
      expect(state.serviceTypeFilter, 'ride');
      expect(state.hasActiveFilters, isTrue);
      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: 'ride',
          category: 'executive',
        ),
      ).called(1);

      await vm.clearFilters();
      state = c.read(driverOpenRidesViewModelProvider);
      expect(state.hasActiveFilters, isFalse);
      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: null,
          category: null,
        ),
      ).called(2); // initial + post-clear reload
    });

    test('loadMore keeps the active filters', () async {
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((inv) async {
        final cursor = inv.namedArguments[#cursor] as String?;
        if (cursor == null) {
          return OpenRideListPage(
            rides: [_openRide(id: 'p1')],
            nextCursor: 'c1',
          );
        }
        return OpenRideListPage(
          rides: [_openRide(id: 'p2')],
          nextCursor: null,
        );
      });

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.setServiceTypeFilter('intercity');
      await vm.loadMore();

      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: 'c1',
          serviceType: 'intercity',
          category: null,
        ),
      ).called(1);
      expect(
        c.read(driverOpenRidesViewModelProvider).rides.map((r) => r.rideId),
        ['p1', 'p2'],
      );
    });

    test('re-selecting the same filter is a no-op (no refetch)', () async {
      var calls = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((_) async {
        calls++;
        return OpenRideListPage(rides: [_openRide()], nextCursor: null);
      });

      final c = container();
      addTearDown(c.dispose);
      c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      await vm.setServiceTypeFilter('ride');
      await vm.setServiceTypeFilter('ride'); // same value — must not refetch
      expect(calls, 2); // loadInitial + one filtered reload only
    });
  });

  group('assigned-driver + passenger regression', () {
    test('assigned rides list still uses ListRidesUseCase only', () async {
      final listRides = MockListRidesUseCase();
      when(
        () => listRides(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          status: any(named: 'status'),
          serviceType: any(named: 'serviceType'),
          as: any(named: 'as'),
        ),
      ).thenAnswer(
        (_) async => RideListPage(rides: [_assignedRide()], nextCursor: null),
      );

      final c = ProviderContainer(
        overrides: [
          listRidesUseCaseProvider.overrideWithValue(listRides),
          failureMapperProvider.overrideWithValue(
            const _PassthroughFailureMapper(),
          ),
        ],
      );
      addTearDown(c.dispose);
      c.listen(driverAssignedRidesViewModelProvider, (_, __) {});
      await c.read(driverAssignedRidesViewModelProvider.notifier).loadInitial();
      expect(
        c.read(driverAssignedRidesViewModelProvider).rides.single.rideId,
        'assigned-1',
      );
      verify(
        () => listRides(
          limit: any(named: 'limit'),
          cursor: null,
          status: 'all',
          serviceType: null,
          as: any(named: 'as'),
        ),
      ).called(1);
    });
  });

  group('DriverOpenRidesView UI', () {
    testWidgets('empty copy avoids nearby language', (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => const OpenRideListPage(rides: [], nextCursor: null),
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            listOpenRidesUseCaseProvider.overrideWithValue(listOpen),
            createOfferUseCaseProvider.overrideWithValue(MockCreateOfferUseCase()),
            idempotencyNonceStoreProvider.overrideWithValue(
              InMemoryIdempotencyNonceStore(),
            ),
            failureMapperProvider.overrideWithValue(
              const _PassthroughFailureMapper(),
            ),
          ],
          child: const MaterialApp(
            home: Scaffold(body: DriverOpenRidesView(active: true)),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('No open ride requests'), findsOneWidget);
      expect(find.textContaining('nearby'), findsNothing);
      expect(find.textContaining('near you'), findsNothing);
    });

    testWidgets('card does not show passengerId or fabricated ETA',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [
            _openRide(distanceKm: null, estimatedDurationMin: null),
          ],
          nextCursor: null,
        ),
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            listOpenRidesUseCaseProvider.overrideWithValue(listOpen),
            createOfferUseCaseProvider
                .overrideWithValue(MockCreateOfferUseCase()),
            idempotencyNonceStoreProvider.overrideWithValue(
              InMemoryIdempotencyNonceStore(),
            ),
            failureMapperProvider.overrideWithValue(
              const _PassthroughFailureMapper(),
            ),
          ],
          child: const MaterialApp(
            home: Scaffold(body: DriverOpenRidesView(active: true)),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('passengerId'), findsNothing);
      expect(find.textContaining('ETA'), findsNothing);
      // Compact request card — identity, route, stats and fare meta; the
      // whole card is tappable with no action buttons.
      expect(find.textContaining('Pickup A'), findsOneWidget);
      expect(find.textContaining('Dest B'), findsOneWidget);
      expect(find.text('Send Offer'), findsNothing);
      expect(find.text('Decline'), findsNothing);
      expect(find.text('Accept'), findsNothing);
      expect(find.text('Rs 250'), findsWidgets);
      // distanceKm/durationMin are null on this fixture — no fabricated
      // distance or ETA pills.
      expect(find.textContaining('Trip'), findsNothing);
      expect(find.textContaining('min to pickup'), findsNothing);
    });

    testWidgets('tapping the request card opens the offer sheet',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );

      await _pumpDriverOpenRidesView(tester, listOpen: listOpen);

      await tester.tap(find.text('Rider'));
      await tester.pumpAndSettle();
      expect(find.text('New Ride Request'), findsOneWidget);

      Navigator.of(tester.element(find.text('New Ride Request').first))
          .pop();
      await tester.pumpAndSettle();

      await _tapRequestCard(tester);
      await tester.pumpAndSettle();

      expect(find.text('New Ride Request'), findsOneWidget);
      expect(find.bySemanticsLabel('Counter Offer'), findsOneWidget);
      expect(find.textContaining('minor units'), findsNothing);
      expect(find.text('Passenger Offer'), findsOneWidget);
      expect(find.text('Rs 250'), findsWidgets);
      // Bottom actions: accept the customer's price or enter a custom one.
      expect(find.textContaining('Accept Rs 250'), findsOneWidget);
      expect(find.text('Custom price'), findsOneWidget);
      expect(find.text('Decline'), findsNothing);
      // Amount field stays hidden until the driver picks Counter Offer.
      expect(find.text('Your offer'), findsNothing);
      await tester.tap(find.bySemanticsLabel('Counter Offer'));
      await tester.pumpAndSettle();
      expect(find.text('Your offer'), findsOneWidget);
      expect(find.text('Send offer'), findsOneWidget);
      expect(find.text('Accept Rs 250 instead'), findsOneWidget);
    });

    testWidgets('offer sheet shows PKR rupees and submits minor units',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      final createOffer = MockCreateOfferUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide(passengerOfferMinor: 31000)],
          nextCursor: null,
        ),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) async => _offer(amountMinor: 35000));

      await _pumpDriverOpenRidesView(
        tester,
        listOpen: listOpen,
        createOffer: createOffer,
      );
      await _tapRequestCard(tester);
      await tester.pumpAndSettle();

      expect(find.text('Passenger Offer'), findsOneWidget);
      expect(find.text('Rs 310'), findsWidgets);

      await tester.tap(find.bySemanticsLabel('Counter Offer'));
      await tester.pumpAndSettle();
      expect(find.text('310'), findsOneWidget);

      await tester.enterText(find.byType(TextField), '350');
      await tester.tap(find.text('Send offer'));
      await tester.pumpAndSettle();

      final body = verify(
        () => createOffer(
          rideId: 'open-1',
          body: captureAny(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).captured.single as Map<String, Object?>;
      expect(body['amountMinor'], 35000);
      expect(body['type'], 'DRIVER_COUNTEROFFER');
    });

    testWidgets('request card is tappable with no action buttons',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(rides: [_openRide()], nextCursor: null),
      );

      await _pumpDriverOpenRidesView(tester, listOpen: listOpen);

      expect(find.text('Send Offer'), findsNothing);
      expect(find.text('Decline'), findsNothing);
      expect(find.text('Accept'), findsNothing);
      // Total trip distance pill comes from the server DTO.
      expect(find.textContaining('Trip'), findsOneWidget);
    });

    testWidgets('request card shows real customer name, rating and distances',
        (tester) async {
      final ride = _openRide(
        passengerDisplayName: 'Ayesha Khan',
        passengerPhotoUrl: 'data:image/png;base64,iVBORw0KGgo=',
        passengerRatingAverage: 4.8,
        passengerRatingCount: 12,
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            driverCurrentPositionProvider.overrideWith(
              (ref) async => const LatLngPoint(lat: 24.85, lng: 67.01),
            ),
          ],
          child: MaterialApp(
            home: Scaffold(
              body: DriverRequestCard(ride: ride, onTap: () {}),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Ayesha Khan'), findsOneWidget);
      expect(find.text('4.8'), findsOneWidget);
      expect(find.textContaining('away'), findsOneWidget);
      expect(find.textContaining('Trip'), findsOneWidget);
      expect(find.textContaining('min to pickup'), findsOneWidget);
    });

    testWidgets('request card hides distance/ETA without a GPS fix',
        (tester) async {
      final ride = _openRide(
        passengerDisplayName: 'Bilal Ahmed',
        passengerRatingAverage: null,
        passengerRatingCount: null,
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            driverCurrentPositionProvider.overrideWith(
              (ref) async => null,
            ),
          ],
          child: MaterialApp(
            home: Scaffold(
              body: DriverRequestCard(ride: ride, onTap: () {}),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Bilal Ahmed'), findsOneWidget);
      expect(find.textContaining('away'), findsNothing);
      expect(find.textContaining('min to pickup'), findsNothing);
      // No rating fabricated when the passenger has none.
      expect(find.text('0.0'), findsNothing);
    });

    testWidgets('offer actions disabled while submit in flight',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      final createOffer = MockCreateOfferUseCase();
      final gate = Completer<RideOffer>();

      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [
            _openRide(id: 'open-a'),
            _openRide(id: 'open-b', pickupAddress: 'Pickup B'),
          ],
          nextCursor: null,
        ),
      );
      when(
        () => createOffer(
          rideId: any(named: 'rideId'),
          body: any(named: 'body'),
          operationKey: any(named: 'operationKey'),
        ),
      ).thenAnswer((_) => gate.future);

      await _pumpDriverOpenRidesView(
        tester,
        listOpen: listOpen,
        createOffer: createOffer,
      );

      await _tapRequestCard(tester, finder: find.byType(DriverRequestCard).first);
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Accept Rs 250').first);
      await tester.pump();
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsWidgets);

      // Sheet accept button is loading/disabled, and every card-level
      // tap target is disabled while the submit is in flight.
      final sheetAccept = tester.widget<DriverActionButton>(
        find.byWidgetPredicate(
          (w) =>
              w is DriverActionButton && w.label.startsWith('Accept Rs'),
        ),
      );
      expect(sheetAccept.isLoading, isTrue);
      expect(sheetAccept.onPressed, isNull);
      final cards = tester
          .widgetList<DriverRequestCard>(find.byType(DriverRequestCard))
          .toList();
      expect(cards, hasLength(2));
      for (final c in cards) {
        expect(c.offerDisabled, isTrue);
      }

      final sheetCount = find.text('New Ride Request').evaluate().length;
      await tester.tap(
        find.byType(DriverRequestCard).last,
        warnIfMissed: false,
      );
      await tester.pump();
      expect(find.text('New Ride Request'), findsNWidgets(sheetCount));

      gate.complete(_offer());
      await tester.pump();
    });

    testWidgets('service filter chip refetches with server param',
        (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_openRide()],
          nextCursor: null,
        ),
      );

      await _pumpDriverOpenRidesView(tester, listOpen: listOpen);

      expect(find.text('Service'), findsOneWidget);
      expect(find.text('Category'), findsOneWidget);

      await tester.ensureVisible(find.text('Intercity'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Intercity'));
      await tester.pumpAndSettle();

      verify(
        () => listOpen(
          limit: openRidesDefaultLimit,
          cursor: null,
          serviceType: 'intercity',
          category: null,
        ),
      ).called(1);
    });

    testWidgets('filtered-empty state offers Clear filters', (tester) async {
      final listOpen = MockListOpenRidesUseCase();
      var calls = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((_) async {
        calls++;
        return const OpenRideListPage(rides: [], nextCursor: null);
      });

      await _pumpDriverOpenRidesView(tester, listOpen: listOpen);
      // Unfiltered empty — no Clear filters affordance.
      expect(find.text('Clear filters'), findsNothing);

      await tester.ensureVisible(find.text('Intercity'));
      await tester.tap(find.text('Intercity'));
      await tester.pumpAndSettle();

      expect(find.text('No open rides match'), findsOneWidget);
      await tester.ensureVisible(find.text('Clear filters'));
      await tester.tap(find.text('Clear filters'));
      await tester.pumpAndSettle();

      // initial + filtered + post-clear reload
      expect(calls, 3);
      expect(find.text('No open ride requests'), findsOneWidget);
    });
  });
}
