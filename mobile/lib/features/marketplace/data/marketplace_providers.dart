import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../app/di/providers.dart';
import 'marketplace_api.dart';
import 'marketplace_models.dart';

final marketplaceApiProvider = Provider<MarketplaceApi>(
  (ref) => MarketplaceApi(ref.watch(apiClientProvider)),
);

String _newRequestId() => 'mk-${const Uuid().v4()}';

/// The signed-in vendor's own listings for one role ('service' | 'rental' |
/// 'cargo'). All statuses except deleted — drafts + paused included.
final myListingsProvider = FutureProvider.autoDispose
    .family<List<MarketplaceListing>, String>((ref, type) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref
          .watch(apiClientProvider)
          .newContext(idempotencyKey: _newRequestId());
      return api.myListings(type: type, context: ctx);
    });

/// Published listings for the customer discovery surfaces — the same
/// published set the backend serves, filtered by the exact catalogue ids.
final publishedListingsProvider = FutureProvider.autoDispose
    .family<ListingPage, PublishedQuery>((ref, query) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.publishedListings(
        type: query.type,
        categoryId: query.categoryId,
        subcategoryId: query.subcategoryId,
        q: query.q,
        city: query.city,
        sort: query.sort,
        context: ctx,
      );
    });

class PublishedQuery {
  const PublishedQuery({
    required this.type,
    this.categoryId,
    this.subcategoryId,
    this.q,
    this.city,
    this.sort,
  });

  final String type;
  final String? categoryId;
  final String? subcategoryId;
  final String? q;

  /// Rental browse only — forwarded to `/marketplace/rental/listings`.
  final String? city;
  final String? sort;

  @override
  bool operator ==(Object other) =>
      other is PublishedQuery &&
      other.type == type &&
      other.categoryId == categoryId &&
      other.subcategoryId == subcategoryId &&
      other.q == q &&
      other.city == city &&
      other.sort == sort;

  @override
  int get hashCode =>
      Object.hash(type, categoryId, subcategoryId, q, city, sort);
}

/// The caller's bookings — role 'customer' for their own requests, 'vendor'
/// for their inbox. Optionally filtered by vertical.
final bookingsProvider = FutureProvider.autoDispose
    .family<List<MarketplaceBooking>, BookingsQuery>((ref, query) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.bookings(role: query.role, type: query.type, context: ctx);
    });

class BookingsQuery {
  const BookingsQuery({required this.role, this.type});

  final String role;
  final String? type;

  @override
  bool operator ==(Object other) =>
      other is BookingsQuery && other.role == role && other.type == type;

  @override
  int get hashCode => Object.hash(role, type);
}

/// STEP 6 — rental bookings (`/marketplace/rental/bookings`). role
/// 'customer' = my stays, 'vendor' = the approved host's inbox.
final rentalBookingsProvider = FutureProvider.autoDispose
    .family<List<RentalBooking>, RentalBookingsQuery>((ref, query) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.rentalBookings(
        role: query.role,
        status: query.status,
        context: ctx,
      );
    });

class RentalBookingsQuery {
  const RentalBookingsQuery({required this.role, this.status});

  final String role;
  final String? status;

  @override
  bool operator ==(Object other) =>
      other is RentalBookingsQuery &&
      other.role == role &&
      other.status == status;

  @override
  int get hashCode => Object.hash(role, status);
}

/// Inquiry thread lists — role 'customer' | 'vendor'.
final rentalInquiriesProvider = FutureProvider.autoDispose
    .family<List<InquiryThread>, String>((ref, role) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.inquiries(role: role, context: ctx);
    });

/// One thread with its messages.
final rentalInquiryProvider = FutureProvider.autoDispose
    .family<({InquiryThread thread, List<InquiryMessage> messages}), String>((
      ref,
      threadId,
    ) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.inquiry(threadId: threadId, context: ctx);
    });

/// Booked nights for a listing's availability calendar.
final rentalAvailabilityProvider = FutureProvider.autoDispose
    .family<List<String>, String>((ref, listingId) async {
      final api = ref.watch(marketplaceApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      final now = DateTime.now();
      String fmt(DateTime d) =>
          '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
      return api.rentalAvailability(
        listingId: listingId,
        from: fmt(now),
        to: fmt(now.add(const Duration(days: 180))),
        context: ctx,
      );
    });

/// Vendor listing mutations — each returns the server-updated listing and
/// invalidates the owning provider so dashboards refresh from source.
final listingMutationsProvider = Provider((ref) {
  final api = ref.watch(marketplaceApiProvider);
  final client = ref.watch(apiClientProvider);

  Future<MarketplaceListing> create(Map<String, dynamic> body) async {
    final listing = await api.createListing(
      body: body,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    ref.invalidate(myListingsProvider(listing.type));
    ref.invalidate(publishedListingsProvider);
    return listing;
  }

  Future<MarketplaceListing> update(
    MarketplaceListing current,
    Map<String, dynamic> patch,
  ) async {
    // Content edits charge the configured listing fee — the idempotency
    // key makes network retries exactly-once server-side.
    final ctx = client.newContext(idempotencyKey: _newRequestId());
    late final MarketplaceListing listing;
    // Moderated rental lifecycle: status flips go through dedicated
    // endpoints (pause/unpause/submit); content edits PATCH with the
    // optimistic-concurrency version and bounce the listing back to draft.
    if (current.type == 'rental' && patch.keys.toSet() == {'status'}) {
      final target = patch['status'];
      listing = switch ((current.status, target)) {
        (_, 'paused') => await api.pauseRentalListing(
            listingId: current.listingId,
            context: ctx,
          ),
        ('paused', 'published' || 'active') => await api.unpauseRentalListing(
            listingId: current.listingId,
            context: ctx,
          ),
        (_, 'published' || 'active') => await api.submitRentalListing(
            listingId: current.listingId,
            context: ctx,
          ),
        _ => throw ArgumentError(
            'Unsupported rental status transition '
            '${current.status} → $target.',
          ),
      };
    } else {
      listing = await api.updateListing(
        listingId: current.listingId,
        patch: patch,
        type: current.type,
        expectedVersion: current.version,
        context: ctx,
      );
    }
    ref.invalidate(myListingsProvider(listing.type));
    ref.invalidate(publishedListingsProvider);
    return listing;
  }

  Future<void> delete(MarketplaceListing listing) async {
    await api.deleteListing(
      listingId: listing.listingId,
      type: listing.type,
      context: client.newContext(),
    );
    ref.invalidate(myListingsProvider(listing.type));
    ref.invalidate(publishedListingsProvider);
  }

  /// Rental availability toggle — dedicated endpoint, never re-moderates.
  Future<MarketplaceListing> setAvailable(
    MarketplaceListing current,
    bool available,
  ) async {
    final listing = await api.setRentalAvailability(
      listingId: current.listingId,
      available: available,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    ref.invalidate(myListingsProvider(listing.type));
    ref.invalidate(publishedListingsProvider);
    return listing;
  }

  return (
    create: create,
    update: update,
    delete: delete,
    setAvailable: setAvailable,
  );
});

/// Booking mutations shared by customer + vendor flows; invalidates both
/// inbox lists so status changes propagate to every open screen.
final bookingMutationsProvider = Provider((ref) {
  final api = ref.watch(marketplaceApiProvider);
  final client = ref.watch(apiClientProvider);

  void refresh() {
    ref.invalidate(bookingsProvider);
  }

  Future<MarketplaceBooking> createBooking({
    required String listingId,
    required Map<String, dynamic> request,
  }) async {
    final booking = await api.createBooking(
      listingId: listingId,
      request: request,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refresh();
    return booking;
  }

  Future<MarketplaceBooking> vendorAction(
    String bookingId,
    String action, {
    int? amount,
    String? note,
  }) async {
    final booking = await api.vendorAction(
      bookingId: bookingId,
      action: action,
      amount: amount,
      note: note,
      context: client.newContext(),
    );
    refresh();
    return booking;
  }

  Future<MarketplaceBooking> customerAction(
    String bookingId,
    String action, {
    String? note,
  }) async {
    final booking = await api.customerAction(
      bookingId: bookingId,
      action: action,
      note: note,
      context: client.newContext(),
    );
    refresh();
    return booking;
  }

  return (
    createBooking: createBooking,
    vendorAction: vendorAction,
    customerAction: customerAction,
  );
});

/// STEP 6 — rental booking + inquiry mutations. Every call returns the
/// server-updated doc and invalidates the affected providers.
final rentalBookingMutationsProvider = Provider((ref) {
  final api = ref.watch(marketplaceApiProvider);
  final client = ref.watch(apiClientProvider);

  void refresh() {
    ref.invalidate(rentalBookingsProvider);
    ref.invalidate(rentalAvailabilityProvider);
    ref.invalidate(rentalInquiriesProvider);
    ref.invalidate(rentalInquiryProvider);
  }

  Future<RentalBooking> request({
    required String listingId,
    required String checkIn,
    required String checkOut,
    required int guests,
    String? note,
  }) async {
    final booking = await api.createRentalBooking(
      listingId: listingId,
      checkIn: checkIn,
      checkOut: checkOut,
      guests: guests,
      note: note,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refresh();
    return booking;
  }

  /// accept | decline | confirm | cancel | complete
  Future<RentalBooking> vendorAction(
    RentalBooking booking,
    String action, {
    String? note,
  }) async {
    final updated = await api.rentalVendorAction(
      bookingId: booking.bookingId,
      action: action,
      note: note,
      expectedVersion: booking.version,
      context: client.newContext(),
    );
    refresh();
    return updated;
  }

  Future<RentalBooking> customerCancel(
    RentalBooking booking, {
    String? note,
  }) async {
    final updated = await api.rentalCustomerCancel(
      bookingId: booking.bookingId,
      note: note,
      expectedVersion: booking.version,
      context: client.newContext(),
    );
    refresh();
    return updated;
  }

  Future<InquiryThread> sendInquiry({
    required String listingId,
    required String body,
  }) async {
    final thread = await api.createInquiry(
      listingId: listingId,
      body: body,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refresh();
    return thread;
  }

  Future<InquiryMessage> replyInquiry({
    required String threadId,
    required String body,
  }) async {
    final message = await api.replyInquiry(
      threadId: threadId,
      body: body,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    ref.invalidate(rentalInquiryProvider(threadId));
    ref.invalidate(rentalInquiriesProvider);
    return message;
  }

  return (
    request: request,
    vendorAction: vendorAction,
    customerCancel: customerCancel,
    sendInquiry: sendInquiry,
    replyInquiry: replyInquiry,
  );
});
