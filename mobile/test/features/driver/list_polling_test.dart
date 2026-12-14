import 'package:fake_async/fake_async.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:ora/app/di/providers.dart';
import 'package:ora/core/errors/failure_mapper.dart';
import 'package:ora/features/driver/presentation/view_models/driver_open_rides_view_model.dart';
import 'package:ora/features/driver/presentation/view_models/list_polling.dart';
import 'package:ora/features/ride/domain/entities/ride.dart';
import 'package:ora/features/ride/domain/use_cases/ride_use_cases.dart';

import '../../helpers/in_memory_idempotency_nonce_store.dart';

class _MockListOpen extends Mock implements ListOpenRidesUseCase {}

class _MockCreateOffer extends Mock implements CreateOfferUseCase {}

class _Mapper extends FailureMapper {
  const _Mapper();
}

OpenRide _ride(String id, {int passengerOfferMinor = 245000}) => OpenRide(
      rideId: id,
      state: 'SEARCHING',
      requestVersion: 1,
      category: 'move_van',
      serviceType: 'move',
      pickup: const LatLngPoint(lat: 31.4, lng: 74.2, address: 'Pickup'),
      destination: const LatLngPoint(lat: 31.5, lng: 74.3, address: 'Dest'),
      recommendedFareMinor: 245000,
      passengerOfferMinor: passengerOfferMinor,
      paymentMethod: 'CASH',
      passengerCount: 1,
      expiresAt: '2099-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
    );

void main() {
  group('BoundedListPoller', () {
    test('ticks on the interval and re-arms until the lifetime cap', () {
      fakeAsync((async) {
        var ticks = 0;
        var now = DateTime(2026);
        final poller = BoundedListPoller(
          onTick: () async {
            ticks++;
          },
          policy: const ListPollingPolicy(
            interval: Duration(seconds: 10),
            maxLifetime: Duration(minutes: 1),
          ),
          now: () => now,
        );
        poller.start();
        async.elapse(const Duration(seconds: 10));
        now = now.add(const Duration(seconds: 10));
        expect(ticks, 1);
        async.elapse(const Duration(seconds: 10));
        now = now.add(const Duration(seconds: 10));
        expect(ticks, 2);
        // Past the 1-minute window — the loop expires instead of running
        // forever.
        now = now.add(const Duration(minutes: 2));
        async.elapse(const Duration(minutes: 2));
        final after = ticks;
        async.elapse(const Duration(minutes: 5));
        expect(ticks, after);
        expect(poller.isExpired, isTrue);
        poller.dispose();
      });
    });

    test('pause stops ticking; resume restarts a live window', () {
      fakeAsync((async) {
        var ticks = 0;
        var now = DateTime(2026);
        final poller = BoundedListPoller(
          onTick: () async {
            ticks++;
          },
          policy: const ListPollingPolicy(
            interval: Duration(seconds: 10),
            maxLifetime: Duration(minutes: 10),
          ),
          now: () => now,
        );
        poller.start();
        poller.pause();
        now = now.add(const Duration(minutes: 1));
        async.elapse(const Duration(minutes: 1));
        expect(ticks, 0);
        poller.resume();
        async.elapse(const Duration(seconds: 10));
        expect(ticks, 1);
        poller.dispose();
      });
    });

    test('resume after expiry earns a single catch-up tick, not a loop',
        () {
      fakeAsync((async) {
        var ticks = 0;
        var now = DateTime(2026);
        final poller = BoundedListPoller(
          onTick: () async {
            ticks++;
          },
          policy: const ListPollingPolicy(
            interval: Duration(seconds: 10),
            maxLifetime: Duration(seconds: 30),
          ),
          now: () => now,
        );
        poller.start();
        now = now.add(const Duration(minutes: 2)); // expire
        async.elapse(const Duration(minutes: 2));
        // One boundary tick fired while the window closed; the loop is
        // expired now.
        final boundary = ticks;
        poller.resume();
        async.flushMicrotasks();
        expect(ticks, boundary + 1); // single catch-up tick
        async.elapse(const Duration(minutes: 5));
        expect(ticks, boundary + 1); // loop did NOT restart
        poller.dispose();
      });
    });

    test('dispose cancels pending ticks', () {
      fakeAsync((async) {
        var ticks = 0;
        final poller = BoundedListPoller(
          onTick: () async {
            ticks++;
          },
          policy: const ListPollingPolicy(
            interval: Duration(seconds: 5),
          ),
        );
        poller.start();
        poller.dispose();
        async.elapse(const Duration(minutes: 1));
        expect(ticks, 0);
      });
    });
  });

  group('DriverOpenRidesViewModel bounded polling', () {
    late _MockListOpen listOpen;
    late int calls;

    ProviderContainer container({ListPollingPolicy? policy}) {
      return ProviderContainer(
        overrides: [
          listOpenRidesUseCaseProvider.overrideWithValue(listOpen),
          createOfferUseCaseProvider.overrideWithValue(_MockCreateOffer()),
          idempotencyNonceStoreProvider
              .overrideWithValue(InMemoryIdempotencyNonceStore()),
          failureMapperProvider.overrideWithValue(const _Mapper()),
          driverListPollingPolicyProvider.overrideWithValue(
            policy ??
                const ListPollingPolicy(
                  interval: Duration(milliseconds: 40),
                  maxLifetime: Duration(minutes: 10),
                ),
          ),
        ],
      );
    }

    setUp(() {
      listOpen = _MockListOpen();
      calls = 0;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer((_) async {
        calls++;
        return OpenRideListPage(rides: [_ride('open-1')], nextCursor: null);
      });
    });

    test('polls without manual refresh and stops on pausePolling',
        () async {
      final c = container();
      addTearDown(c.dispose);
      final sub = c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      expect(calls, 1);

      // Poll ticks keep the feed fresh without user interaction.
      await Future<void>.delayed(const Duration(milliseconds: 150));
      expect(calls, greaterThan(1));

      // Backgrounded — polling stops; no more fetches until resume.
      vm.pausePolling();
      final before = calls;
      await Future<void>.delayed(const Duration(milliseconds: 200));
      expect(calls, before);

      // Foregrounded — the bounded loop resumes and fetches again.
      vm.resumePolling();
      await Future<void>.delayed(const Duration(milliseconds: 150));
      expect(calls, greaterThan(before));
    });

    test('tick refreshes server truth — updated fare lands without pull',
        () async {
      var amount = 245000;
      when(
        () => listOpen(
          limit: any(named: 'limit'),
          cursor: any(named: 'cursor'),
          serviceType: any(named: 'serviceType'),
          category: any(named: 'category'),
        ),
      ).thenAnswer(
        (_) async => OpenRideListPage(
          rides: [_ride('open-1', passengerOfferMinor: amount)],
          nextCursor: null,
        ),
      );

      final c = container();
      addTearDown(c.dispose);
      final sub = c.listen(driverOpenRidesViewModelProvider, (_, __) {});
      addTearDown(sub.close);
      final vm = c.read(driverOpenRidesViewModelProvider.notifier);
      await vm.loadInitial();
      expect(
        c.read(driverOpenRidesViewModelProvider).rides.single
            .passengerOfferMinor,
        245000,
      );

      amount = 250000; // passenger countered — no manual refresh needed
      await Future<void>.delayed(const Duration(milliseconds: 150));
      expect(
        c.read(driverOpenRidesViewModelProvider).rides.single
            .passengerOfferMinor,
        250000,
      );
    });
  });
}
