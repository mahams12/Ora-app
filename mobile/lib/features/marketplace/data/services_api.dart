import '../../../core/network/api_client.dart';
import '../../../core/network/request_context.dart';
import 'services_models.dart';

/// Remote data source for the independent services marketplace module —
/// every endpoint under /v1/marketplace/services/*. Nothing here touches
/// the legacy /vendor/listings stack or the rental module.
class ServicesApi {
  const ServicesApi(this._apiClient);

  final ApiClient _apiClient;

  Map<String, dynamic> _data(Map<String, dynamic>? response) =>
      (response?['data'] as Map<String, dynamic>?) ?? const {};

  /// GET /vendors/service/application-status — the provider's own
  /// registration state incl. admin-approved category ids. Category
  /// pickers must be limited to this set.
  Future<Map<String, dynamic>> vendorStatus({
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/vendors/service/application-status',
      context: context,
    );
    return _data(response.data);
  }

  // ---- Customer discovery ----

  Future<({List<ServiceListing> items, String? nextCursor})> browse({
    String? categoryId,
    String? subcategoryId,
    String? city,
    String? q,
    String? sort,
    String? cursor,
    int? limit,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/listings',
      queryParameters: {
        if (categoryId != null) 'categoryId': categoryId,
        if (subcategoryId != null) 'subcategoryId': subcategoryId,
        if (city != null) 'city': city,
        if (q != null && q.isNotEmpty) 'q': q,
        if (sort != null) 'sort': sort,
        if (cursor != null) 'cursor': cursor,
        if (limit != null) 'limit': '$limit',
      },
      context: context,
    );
    final data = _data(response.data);
    return (
      items: [
        for (final item in (data['items'] as List<dynamic>? ?? const []))
          ServiceListing.fromJson(item as Map<String, dynamic>),
      ],
      nextCursor: data['nextCursor'] as String?,
    );
  }

  Future<ServiceListing> detail({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId',
      context: context,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<({ServiceProviderProfile profile, List<ServiceListing> listings})>
      providerProfile({
    required String vendorId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/providers/$vendorId',
      context: context,
    );
    final data = _data(response.data);
    return (
      profile: ServiceProviderProfile.fromJson(
        data['profile'] as Map<String, dynamic>,
      ),
      listings: [
        for (final item in (data['listings'] as List<dynamic>? ?? const []))
          ServiceListing.fromJson(item as Map<String, dynamic>),
      ],
    );
  }

  // ---- Vendor listing management ----

  /// The post form collects one free-text location, but the services
  /// contract splits it: `city` (required, 2–80), `area` (optional, 2–80),
  /// `address` (optional, 5–300). Map-picked addresses run long — sending
  /// the whole string as `city` blew the 80-char cap and the backend
  /// rejected the listing. Split at the last comma like the rental adapter:
  /// last segment is the city, the head is the area when it fits, and the
  /// full text always lands in address so nothing is lost.
  Map<String, dynamic> _splitLocationBody(Map<String, dynamic> body) {
    final location = (body['city'] as String? ?? '').trim();
    if (location.isEmpty || location.length <= 80 && !location.contains(',')) {
      return body; // already a plain short city — nothing to split
    }
    var city = location;
    String? area;
    final comma = location.lastIndexOf(',');
    if (comma > 0) {
      area = location.substring(0, comma).trim();
      city = location.substring(comma + 1).trim();
    }
    return {
      ...body,
      if (city.length >= 2 && city.length <= 80) 'city': city,
      // City is required — if even the tail segment doesn't fit, fall back
      // to a clamped form rather than dropping the key entirely.
      if (city.length < 2 || city.length > 80)
        'city': city.length > 80 ? city.substring(0, 80) : location,
      if (area != null && area.length >= 2 && area.length <= 80)
        'area': area,
      if (location.length >= 5)
        'address': location.length <= 300
            ? location
            : location.substring(0, 300),
    };
  }


  Future<ServiceListing> createListing({
    required Map<String, dynamic> body,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/listings',
      data: _splitLocationBody(body),
      context: context,
      idempotent: true,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<List<ServiceListing>> myListings({
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/mine',
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ServiceListing.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<ServiceListing> updateListing({
    required String listingId,
    required Map<String, dynamic> body,
    int? expectedVersion,
    required RequestContext context,
  }) async {
    final response = await _apiClient.patch<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId',
      data: {
        ..._splitLocationBody(body),
        if (expectedVersion != null) 'expectedVersion': expectedVersion,
      },
      context: context,
      idempotent: true,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<ServiceListing> submit({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId/submit',
      context: context,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<ServiceListing> pause({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId/pause',
      context: context,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<ServiceListing> unpause({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId/unpause',
      context: context,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  Future<ServiceListing> deleteListing({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.delete<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId',
      context: context,
      idempotent: true,
    );
    return ServiceListing.fromJson(_data(response.data));
  }

  // ---- Category access ----

  Future<ServiceCategoryRequest> requestCategoryAccess({
    required List<String> categoryIds,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/category-requests',
      data: {'categoryIds': categoryIds},
      context: context,
    );
    return ServiceCategoryRequest.fromJson(_data(response.data));
  }

  Future<List<ServiceCategoryRequest>> myCategoryRequests({
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/category-requests',
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ServiceCategoryRequest.fromJson(item as Map<String, dynamic>),
    ];
  }

  // ---- Inquiries (chat) ----

  Future<({ServiceInquiryThread thread, bool created})> createInquiry({
    required String listingId,
    required String body,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/inquiries',
      data: {'listingId': listingId, 'body': body},
      context: context,
      idempotent: true,
    );
    final data = _data(response.data);
    return (
      thread: ServiceInquiryThread.fromJson(
        data['thread'] as Map<String, dynamic>,
      ),
      created: data['created'] as bool? ?? false,
    );
  }

  Future<List<ServiceInquiryThread>> inquiries({
    String role = 'customer',
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/inquiries',
      queryParameters: {'role': role},
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ServiceInquiryThread.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<
      ({
        ServiceInquiryThread thread,
        List<ServiceInquiryMessage> messages,
      })> inquiry({
    required String threadId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/inquiries/$threadId',
      context: context,
    );
    final data = _data(response.data);
    return (
      thread: ServiceInquiryThread.fromJson(
        data['thread'] as Map<String, dynamic>,
      ),
      messages: [
        for (final item in (data['messages'] as List<dynamic>? ?? const []))
          ServiceInquiryMessage.fromJson(item as Map<String, dynamic>),
      ],
    );
  }

  Future<ServiceInquiryMessage> reply({
    required String threadId,
    required String body,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/inquiries/$threadId/reply',
      data: {'body': body},
      context: context,
    );
    return ServiceInquiryMessage.fromJson(
      _data(response.data)['message'] as Map<String, dynamic>,
    );
  }

  Future<ServiceInquiryThread> confirmCompletion({
    required String threadId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/inquiries/$threadId/confirm-completion',
      context: context,
    );
    return ServiceInquiryThread.fromJson(_data(response.data));
  }

  // ---- Reviews ----

  Future<ServiceReview> createReview({
    required String threadId,
    required String targetType,
    required int rating,
    String? text,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/services/reviews',
      data: {
        'threadId': threadId,
        'targetType': targetType,
        'rating': rating,
        if (text != null && text.isNotEmpty) 'text': text,
      },
      context: context,
    );
    return ServiceReview.fromJson(_data(response.data));
  }

  Future<List<ServiceReview>> listingReviews({
    required String listingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/listings/$listingId/reviews',
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ServiceReview.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<List<ServiceReview>> providerReviews({
    required String vendorId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/providers/$vendorId/reviews',
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ServiceReview.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<List<ReviewableInteraction>> reviewable({
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/services/reviewable',
      context: context,
    );
    return [
      for (final item
          in (_data(response.data)['items'] as List<dynamic>? ?? const []))
        ReviewableInteraction.fromJson(item as Map<String, dynamic>),
    ];
  }
}
