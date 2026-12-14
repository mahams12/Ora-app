import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../app/di/providers.dart';
import 'services_api.dart';
import 'services_models.dart';

final servicesApiProvider = Provider<ServicesApi>(
  (ref) => ServicesApi(ref.watch(apiClientProvider)),
);

String _newRequestId() => 'svc-${const Uuid().v4()}';

class ServiceBrowseQuery {
  const ServiceBrowseQuery({
    this.categoryId,
    this.subcategoryId,
    this.city,
    this.q,
    this.sort,
  });

  final String? categoryId;
  final String? subcategoryId;
  final String? city;
  final String? q;
  final String? sort;

  @override
  bool operator ==(Object other) =>
      other is ServiceBrowseQuery &&
      other.categoryId == categoryId &&
      other.subcategoryId == subcategoryId &&
      other.city == city &&
      other.q == q &&
      other.sort == sort;

  @override
  int get hashCode => Object.hash(categoryId, subcategoryId, city, q, sort);
}

/// Customer browse — active services listings only; contact details are
/// never present in these payloads (backend-enforced).
final serviceListingsProvider = FutureProvider.autoDispose
    .family<List<ServiceListing>, ServiceBrowseQuery>((ref, query) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      final page = await api.browse(
        categoryId: query.categoryId,
        subcategoryId: query.subcategoryId,
        city: query.city,
        q: query.q,
        sort: query.sort,
        context: ctx,
      );
      return page.items;
    });

/// Listing detail — carries contact disclosures + full gallery.
final serviceListingDetailProvider = FutureProvider.autoDispose
    .family<ServiceListing, String>((ref, listingId) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.detail(listingId: listingId, context: ctx);
    });

/// Provider profile + their active listings.
final serviceProviderProfileProvider = FutureProvider.autoDispose
    .family<({ServiceProviderProfile profile, List<ServiceListing> listings}), String>(
      (ref, vendorId) async {
        final api = ref.watch(servicesApiProvider);
        final ctx = ref.watch(apiClientProvider).newContext();
        return api.providerProfile(vendorId: vendorId, context: ctx);
      },
    );

/// The signed-in provider's own listings — all statuses.
final myServiceListingsProvider = FutureProvider.autoDispose<List<ServiceListing>>((ref) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.myListings(context: ctx);
    });

/// Reviews for one listing (product-level, Daraz-style).
final serviceListingReviewsProvider = FutureProvider.autoDispose
    .family<List<ServiceReview>, String>((ref, listingId) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.listingReviews(listingId: listingId, context: ctx);
    });

/// Reviews for one provider (seller-level).
final serviceProviderReviewsProvider = FutureProvider.autoDispose
    .family<List<ServiceReview>, String>((ref, vendorId) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.providerReviews(vendorId: vendorId, context: ctx);
    });

/// Inquiry inbox — role 'customer' | 'vendor'.
final serviceInquiriesProvider = FutureProvider.autoDispose
    .family<List<ServiceInquiryThread>, String>((ref, role) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.inquiries(role: role, context: ctx);
    });

/// One inquiry thread with messages.
final serviceInquiryProvider = FutureProvider.autoDispose
    .family<
      ({
        ServiceInquiryThread thread,
        List<ServiceInquiryMessage> messages,
      }),
      String
    >((ref, threadId) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.inquiry(threadId: threadId, context: ctx);
    });

/// Completed interactions awaiting the customer's review.
final reviewableInteractionsProvider = FutureProvider.autoDispose<List<ReviewableInteraction>>((ref) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.reviewable(context: ctx);
    });

/// The provider's category-access requests.
final myCategoryRequestsProvider = FutureProvider.autoDispose<List<ServiceCategoryRequest>>((ref) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.myCategoryRequests(context: ctx);
    });

/// The signed-in provider's services registration state — drives
/// category gating in the posting form (approved categories only).
final serviceVendorStatusProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
      final api = ref.watch(servicesApiProvider);
      final ctx = ref.watch(apiClientProvider).newContext();
      return api.vendorStatus(context: ctx);
    });

/// Services mutations — listings, inquiries, completion, reviews. Every
/// call invalidates the affected providers so open screens refresh.
final serviceMutationsProvider = Provider((ref) {
  final api = ref.watch(servicesApiProvider);
  final client = ref.watch(apiClientProvider);

  void refreshAll() {
    ref.invalidate(myServiceListingsProvider);
    ref.invalidate(serviceListingsProvider);
    ref.invalidate(serviceInquiriesProvider);
    ref.invalidate(serviceInquiryProvider);
    ref.invalidate(reviewableInteractionsProvider);
    ref.invalidate(serviceListingReviewsProvider);
    ref.invalidate(serviceProviderReviewsProvider);
    ref.invalidate(serviceProviderProfileProvider);
    ref.invalidate(serviceListingDetailProvider);
    ref.invalidate(myCategoryRequestsProvider);
  }

  Future<ServiceListing> createListing(Map<String, dynamic> body) async {
    final listing = await api.createListing(
      body: body,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceListing> updateListing(
    ServiceListing current,
    Map<String, dynamic> body,
  ) async {
    final listing = await api.updateListing(
      listingId: current.listingId,
      body: body,
      expectedVersion: current.version,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceListing> submit(String listingId) async {
    final listing = await api.submit(
      listingId: listingId,
      context: client.newContext(),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceListing> pause(String listingId) async {
    final listing = await api.pause(
      listingId: listingId,
      context: client.newContext(),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceListing> unpause(String listingId) async {
    final listing = await api.unpause(
      listingId: listingId,
      context: client.newContext(),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceListing> deleteListing(String listingId) async {
    final listing = await api.deleteListing(
      listingId: listingId,
      context: client.newContext(),
    );
    refreshAll();
    return listing;
  }

  Future<ServiceInquiryThread> sendInquiry({
    required String listingId,
    required String body,
  }) async {
    final result = await api.createInquiry(
      listingId: listingId,
      body: body,
      context: client.newContext(idempotencyKey: _newRequestId()),
    );
    refreshAll();
    return result.thread;
  }

  Future<void> reply({
    required String threadId,
    required String body,
  }) async {
    await api.reply(
      threadId: threadId,
      body: body,
      context: client.newContext(),
    );
    ref.invalidate(serviceInquiryProvider(threadId));
    ref.invalidate(serviceInquiriesProvider);
  }

  Future<ServiceInquiryThread> confirmCompletion(String threadId) async {
    final thread = await api.confirmCompletion(
      threadId: threadId,
      context: client.newContext(),
    );
    refreshAll();
    return thread;
  }

  Future<ServiceReview> createReview({
    required String threadId,
    required String targetType,
    required int rating,
    String? text,
  }) async {
    final review = await api.createReview(
      threadId: threadId,
      targetType: targetType,
      rating: rating,
      text: text,
      context: client.newContext(),
    );
    refreshAll();
    return review;
  }

  Future<ServiceCategoryRequest> requestCategoryAccess(
    List<String> categoryIds,
  ) async {
    final req = await api.requestCategoryAccess(
      categoryIds: categoryIds,
      context: client.newContext(),
    );
    refreshAll();
    return req;
  }

  return (
    createListing: createListing,
    updateListing: updateListing,
    submit: submit,
    pause: pause,
    unpause: unpause,
    deleteListing: deleteListing,
    sendInquiry: sendInquiry,
    reply: reply,
    confirmCompletion: confirmCompletion,
    createReview: createReview,
    requestCategoryAccess: requestCategoryAccess,
  );
});
