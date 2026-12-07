import 'package:flutter_test/flutter_test.dart';
import 'package:ora/features/ride/domain/entities/ride.dart';

OpenRide _openRide({
  String state = 'SEARCHING',
  int hoursToExpiry = 20,
}) {
  return OpenRide(
    rideId: 'r1',
    state: state,
    requestVersion: 1,
    category: 'move_loader',
    serviceType: 'move',
    pickup: const LatLngPoint(lat: 24.8, lng: 67.0),
    destination: const LatLngPoint(lat: 33.6, lng: 73.0),
    recommendedFareMinor: 7000000,
    passengerOfferMinor: 7000000,
    paymentMethod: 'CASH',
    passengerCount: 0,
    expiresAt: DateTime.now()
        .add(Duration(hours: hoursToExpiry))
        .toIso8601String(),
    createdAt: DateTime.now().toIso8601String(),
  );
}

RideOffer _offer(String status) {
  return RideOffer(
    offerId: 'o1',
    rideId: 'r1',
    driverId: 'd1',
    amountMinor: 7000000,
    currency: 'PKR',
    type: 'PASSENGER_PRICE_ACCEPTED',
    status: status,
    requestVersion: 1,
    expiresAt: DateTime.now().toIso8601String(),
    createdAt: DateTime.now().toIso8601String(),
  );
}

void main() {
  group('DriverOfferEntry', () {
    test('expired offer on a still-open unassigned ride can be re-offered', () {
      final entry = DriverOfferEntry(
        offer: _offer('EXPIRED'),
        ride: _openRide(),
        rideAssigned: false,
      );
      expect(entry.rideOpen, isTrue);
      expect(entry.canReoffer, isTrue);
    });

    test('pending offer can never be re-offered', () {
      final entry = DriverOfferEntry(
        offer: _offer('PENDING'),
        ride: _openRide(),
        rideAssigned: false,
      );
      expect(entry.canReoffer, isFalse);
    });

    test('superseded (rejected) offer on a still-open ride can be '
        're-offered — matches backend overwrite of dead offers', () {
      final entry = DriverOfferEntry(
        offer: _offer('SUPERSEDED'),
        ride: _openRide(),
        rideAssigned: false,
      );
      expect(entry.canReoffer, isTrue);
    });

    test('expired offer on an assigned ride cannot be re-offered', () {
      final entry = DriverOfferEntry(
        offer: _offer('EXPIRED'),
        ride: _openRide(),
        rideAssigned: true,
      );
      expect(entry.rideOpen, isFalse);
      expect(entry.canReoffer, isFalse);
    });

    test('expired offer on a ride past its availability window is dead', () {
      final entry = DriverOfferEntry(
        offer: _offer('EXPIRED'),
        ride: _openRide(hoursToExpiry: -1),
        rideAssigned: false,
      );
      expect(entry.rideOpen, isFalse);
      expect(entry.canReoffer, isFalse);
    });

    test('withdrawn offer on open ride can be re-offered', () {
      final entry = DriverOfferEntry(
        offer: _offer('WITHDRAWN'),
        ride: _openRide(),
        rideAssigned: false,
      );
      expect(entry.canReoffer, isTrue);
    });

    group('visibleInOffersGiven', () {
      test('pending offer on an open ride is visible', () {
        final entry = DriverOfferEntry(
          offer: _offer('PENDING'),
          ride: _openRide(),
          rideAssigned: false,
        );
        expect(entry.visibleInOffersGiven, isTrue);
      });

      test('cancelled request is removed — never shown as expired', () {
        // Server flips pending offers to EXPIRED with reason
        // parent_ride_cancelled; the entry must disappear entirely.
        final entry = DriverOfferEntry(
          offer: _offer('EXPIRED'),
          ride: _openRide(state: 'CANCELLED'),
          rideAssigned: false,
        );
        expect(entry.rideCancelled, isTrue);
        expect(entry.visibleInOffersGiven, isFalse);
        expect(entry.canReoffer, isFalse);
      });

      test('cancelled request hides even a still-PENDING offer', () {
        final entry = DriverOfferEntry(
          offer: _offer('PENDING'),
          ride: _openRide(state: 'CANCELLED'),
          rideAssigned: false,
        );
        expect(entry.visibleInOffersGiven, isFalse);
      });

      test('selected offer on a ride assigned to me moves to Active', () {
        final entry = DriverOfferEntry(
          offer: _offer('SELECTED'),
          ride: _openRide(),
          rideAssigned: true,
        );
        expect(entry.visibleInOffersGiven, isFalse);
      });

      test('expired offer on a naturally expired-open ride stays visible', () {
        // Not a cancellation — the request simply aged out of its window.
        // The Expired status is truthful here and re-offer stays possible.
        final entry = DriverOfferEntry(
          offer: _offer('EXPIRED'),
          ride: _openRide(),
          rideAssigned: false,
        );
        expect(entry.visibleInOffersGiven, isTrue);
      });
    });
  });
}
