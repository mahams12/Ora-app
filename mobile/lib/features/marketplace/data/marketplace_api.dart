import '../../../core/network/api_client.dart';
import '../../../core/network/request_context.dart';
import 'marketplace_models.dart';

/// Remote data source for the vendor marketplace.
///
/// Legacy cargo/service listings hit `/vendor/listings*` and the legacy
/// `/marketplace/listings` discovery endpoint. Rental listings (D-02
/// `vendors/{uid}_rental` model) route to `/marketplace/rental/*` — the
/// moderated lifecycle (draft → pending_review → active); responses are
/// projected onto [MarketplaceListing] so views stay unchanged.
class MarketplaceApi {
  const MarketplaceApi(this._apiClient);

  final ApiClient _apiClient;

  // ---- Vendor listing management ----

  Future<MarketplaceListing> createListing({
    required Map<String, dynamic> body,
    required RequestContext context,
  }) async {
    if (body['type'] == 'rental') {
      return _createRentalListing(body, context);
    }
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/vendor/listings',
      data: body,
      context: context,
      idempotent: true,
    );
    return MarketplaceListing.fromJson(
      response.data!['listing'] as Map<String, dynamic>,
    );
  }

  Future<List<MarketplaceListing>> myListings({
    required String type,
    required RequestContext context,
  }) async {
    if (type == 'rental') {
      final response = await _apiClient.get<Map<String, dynamic>>(
        '/marketplace/rental/mine',
        context: context,
      );
      return _rentalListingList(response.data);
    }
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/vendor/listings',
      queryParameters: {'type': type},
      context: context,
    );
    return [
      for (final item
          in (response.data!['listings'] as List<dynamic>? ?? const []))
        MarketplaceListing.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<MarketplaceListing> updateListing({
    required String listingId,
    required Map<String, dynamic> patch,
    String? type,
    int? expectedVersion,
    required RequestContext context,
  }) async {
    if (type == 'rental') {
      return _patchRentalListing(
        listingId,
        patch,
        expectedVersion: expectedVersion,
        context: context,
      );
    }
    final response = await _apiClient.patch<Map<String, dynamic>>(
      '/vendor/listings/$listingId',
      data: patch,
      context: context,
      idempotent: true,
    );
    return MarketplaceListing.fromJson(
      response.data!['listing'] as Map<String, dynamic>,
    );
  }

  Future<void> deleteListing({
    required String listingId,
    String? type,
    required RequestContext context,
  }) async {
    if (type == 'rental') {
      // Moderated rental lifecycle: vendor-initiated soft delete — the
      // record stays server-side for audit but leaves every surface.
      await _apiClient.post<void>(
        '/marketplace/rental/listings/$listingId/delete',
        context: context,
        idempotent: true,
      );
      return;
    }
    await _apiClient.delete<void>(
      '/vendor/listings/$listingId',
      context: context,
      idempotent: true,
    );
  }

  // ---- Customer discovery ----

  Future<ListingPage> publishedListings({
    required String type,
    String? categoryId,
    String? subcategoryId,
    String? q,
    String? city,
    String? sort,
    String? cursor,
    required RequestContext context,
  }) async {
    if (type == 'rental') {
      final response = await _apiClient.get<Map<String, dynamic>>(
        '/marketplace/rental/listings',
        queryParameters: {
          if (categoryId != null) 'categoryId': categoryId,
          // The new browse API filters by propertyType (= legacy
          // subcategoryId).
          if (subcategoryId != null) 'propertyType': subcategoryId,
          if (city != null && city.isNotEmpty) 'city': city,
          if (q != null && q.isNotEmpty) 'q': q,
          // newest | price_asc | price_desc | rating_desc
          if (sort != null) 'sort': sort,
          if (cursor != null) 'cursor': cursor,
          'limit': '24',
        },
        context: context,
      );
      final payload = response.data?['data'];
      return ListingPage(
        items: _rentalListingList(response.data),
        nextCursor:
            payload is Map ? payload['nextCursor'] as String? : null,
      );
    }
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/listings',
      queryParameters: {
        'type': type,
        if (categoryId != null) 'categoryId': categoryId,
        if (subcategoryId != null) 'subcategoryId': subcategoryId,
        if (q != null && q.isNotEmpty) 'q': q,
        if (cursor != null) 'cursor': cursor,
        'limit': '50',
      },
      context: context,
    );
    return ListingPage(
      items: [
        for (final item
            in (response.data!['listings'] as List<dynamic>? ?? const []))
          MarketplaceListing.fromJson(item as Map<String, dynamic>),
      ],
      nextCursor: response.data!['nextCursor'] as String?,
    );
  }

  Future<MarketplaceListing> getPublishedListing({
    required String listingId,
    String? type,
    required RequestContext context,
  }) async {
    if (type == 'rental') {
      final response = await _apiClient.get<Map<String, dynamic>>(
        '/marketplace/rental/listings/$listingId',
        context: context,
      );
      return _rentalListingFromJson(
        response.data!['data'] as Map<String, dynamic>,
      );
    }
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/listings/$listingId',
      context: context,
    );
    return MarketplaceListing.fromJson(
      response.data!['listing'] as Map<String, dynamic>,
    );
  }

  // ---- Booking / quotation workflow ----

  Future<MarketplaceBooking> createBooking({
    required String listingId,
    required Map<String, dynamic> request,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/bookings',
      data: {'listingId': listingId, 'request': request},
      context: context,
      idempotent: true,
    );
    return MarketplaceBooking.fromJson(
      response.data!['booking'] as Map<String, dynamic>,
    );
  }

  /// `role` = 'customer' (my requests) or 'vendor' (my inbox).
  Future<List<MarketplaceBooking>> bookings({
    required String role,
    String? type,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/bookings',
      queryParameters: {'role': role, if (type != null) 'type': type},
      context: context,
    );
    return [
      for (final item
          in (response.data!['bookings'] as List<dynamic>? ?? const []))
        MarketplaceBooking.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<MarketplaceBooking> getBooking({
    required String bookingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/bookings/$bookingId',
      context: context,
    );
    return MarketplaceBooking.fromJson(
      response.data!['booking'] as Map<String, dynamic>,
    );
  }

  /// quote | accept | reject | cancel | start | complete
  Future<MarketplaceBooking> vendorAction({
    required String bookingId,
    required String action,
    int? amount,
    String? note,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/bookings/$bookingId/vendor-action',
      data: {
        'action': action,
        if (amount != null) 'amount': amount,
        if (note != null && note.isNotEmpty) 'note': note,
      },
      context: context,
      idempotent: true,
    );
    return MarketplaceBooking.fromJson(
      response.data!['booking'] as Map<String, dynamic>,
    );
  }

  /// accept (a quote) | cancel
  Future<MarketplaceBooking> customerAction({
    required String bookingId,
    required String action,
    String? note,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/bookings/$bookingId/customer-action',
      data: {
        'action': action,
        if (note != null && note.isNotEmpty) 'note': note,
      },
      context: context,
      idempotent: true,
    );
    return MarketplaceBooking.fromJson(
      response.data!['booking'] as Map<String, dynamic>,
    );
  }

  // ---- STEP 6: rental bookings (/v1/marketplace/rental/bookings*) ----

  Future<RentalBooking> createRentalBooking({
    required String listingId,
    required String checkIn,
    required String checkOut,
    required int guests,
    String? note,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/bookings',
      data: {
        'listingId': listingId,
        'checkIn': checkIn,
        'checkOut': checkOut,
        'guests': guests,
        if (note != null && note.isNotEmpty) 'note': note,
      },
      context: context,
      idempotent: true,
    );
    return RentalBooking.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  /// `role` = 'customer' (my stays) or 'vendor' (booking inbox).
  Future<List<RentalBooking>> rentalBookings({
    required String role,
    String? status,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/rental/bookings',
      queryParameters: {
        'role': role,
        if (status != null) 'status': status,
        'limit': '50',
      },
      context: context,
    );
    final payload = response.data?['data'];
    final items = payload is Map ? payload['items'] : null;
    return [
      for (final item in (items as List<dynamic>? ?? const []))
        RentalBooking.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<RentalBooking> getRentalBooking({
    required String bookingId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/rental/bookings/$bookingId',
      context: context,
    );
    return RentalBooking.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  /// accept | decline | confirm | cancel | complete
  Future<RentalBooking> rentalVendorAction({
    required String bookingId,
    required String action,
    String? note,
    int? expectedVersion,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/bookings/$bookingId/vendor-action',
      data: {
        'action': action,
        if (note != null && note.isNotEmpty) 'note': note,
        if (expectedVersion != null) 'expectedVersion': expectedVersion,
      },
      context: context,
      idempotent: true,
    );
    return RentalBooking.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  Future<RentalBooking> rentalCustomerCancel({
    required String bookingId,
    String? note,
    int? expectedVersion,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/bookings/$bookingId/customer-action',
      data: {
        'action': 'cancel',
        if (note != null && note.isNotEmpty) 'note': note,
        if (expectedVersion != null) 'expectedVersion': expectedVersion,
      },
      context: context,
      idempotent: true,
    );
    return RentalBooking.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  /// Booked nights for the availability calendar.
  Future<List<String>> rentalAvailability({
    required String listingId,
    required String from,
    required String to,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/rental/listings/$listingId/availability',
      queryParameters: {'from': from, 'to': to},
      context: context,
    );
    final payload = response.data?['data'];
    final dates = payload is Map ? payload['bookedDates'] : null;
    return [
      for (final d in (dates as List<dynamic>? ?? const []))
        if (d is String) d,
    ];
  }

  // ---- STEP 6: inquiries (/v1/marketplace/rental/inquiries*) ----

  /// Opens (or reuses) the (guest, listing) thread and sends `body`.
  Future<InquiryThread> createInquiry({
    required String listingId,
    required String body,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/inquiries',
      data: {'listingId': listingId, 'body': body},
      context: context,
      idempotent: true,
    );
    return InquiryThread.fromJson(
      (response.data!['data'] as Map<String, dynamic>)['thread']
          as Map<String, dynamic>,
    );
  }

  Future<List<InquiryThread>> inquiries({
    required String role,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/rental/inquiries',
      queryParameters: {'role': role},
      context: context,
    );
    final payload = response.data?['data'];
    final items = payload is Map ? payload['items'] : null;
    return [
      for (final item in (items as List<dynamic>? ?? const []))
        InquiryThread.fromJson(item as Map<String, dynamic>),
    ];
  }

  Future<({InquiryThread thread, List<InquiryMessage> messages})> inquiry({
    required String threadId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/marketplace/rental/inquiries/$threadId',
      context: context,
    );
    final payload = response.data!['data'] as Map<String, dynamic>;
    return (
      thread: InquiryThread.fromJson(
        payload['thread'] as Map<String, dynamic>,
      ),
      messages: [
        for (final m in (payload['messages'] as List<dynamic>? ?? const []))
          InquiryMessage.fromJson(m as Map<String, dynamic>),
      ],
    );
  }

  Future<InquiryMessage> replyInquiry({
    required String threadId,
    required String body,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/inquiries/$threadId/messages',
      data: {'body': body},
      context: context,
      idempotent: true,
    );
    return InquiryMessage.fromJson(
      (response.data!['data'] as Map<String, dynamic>)['message']
          as Map<String, dynamic>,
    );
  }

  // ---- Rental marketplace adapter (/v1/marketplace/rental/*) ----
  //
  // New moderated lifecycle: create lands a draft, submit moves it to
  // pending_review, and it only becomes publicly visible once an admin
  // approves it. Posting therefore = create + submit in one user action.

  /// Create a draft then immediately submit it — approved vendors go live
  /// directly; there is no per-listing admin review.
  Future<MarketplaceListing> _createRentalListing(
    Map<String, dynamic> body,
    RequestContext context,
  ) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/listings',
      data: _toRentalListingBody(body),
      context: context,
      idempotent: true,
    );
    final draft = response.data!['data'] as Map<String, dynamic>;
    return submitRentalListing(
      listingId: draft['listingId'] as String,
      context: context,
    );
  }

  /// Content edits on a reviewed listing return it to draft server-side.
  Future<MarketplaceListing> _patchRentalListing(
    String listingId,
    Map<String, dynamic> patch, {
    int? expectedVersion,
    required RequestContext context,
  }) async {
    final response = await _apiClient.patch<Map<String, dynamic>>(
      '/marketplace/rental/listings/$listingId',
      data: {
        ..._toRentalListingBody(patch),
        if (expectedVersion != null) 'expectedVersion': expectedVersion,
      },
      context: context,
      idempotent: true,
    );
    return _rentalListingFromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  Future<MarketplaceListing> submitRentalListing({
    required String listingId,
    required RequestContext context,
  }) =>
      _rentalAction(listingId, 'submit', context);

  Future<MarketplaceListing> pauseRentalListing({
    required String listingId,
    required RequestContext context,
  }) =>
      _rentalAction(listingId, 'pause', context);

  Future<MarketplaceListing> unpauseRentalListing({
    required String listingId,
    required RequestContext context,
  }) =>
      _rentalAction(listingId, 'unpause', context);

  /// Vendor availability toggle — visible-but-unavailable, never triggers
  /// re-moderation (unlike content edits).
  Future<MarketplaceListing> setRentalAvailability({
    required String listingId,
    required bool available,
    required RequestContext context,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/listings/$listingId/availability',
      data: {'available': available},
      context: context,
      idempotent: true,
    );
    return _rentalListingFromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  Future<MarketplaceListing> _rentalAction(
    String listingId,
    String action,
    RequestContext context,
  ) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/marketplace/rental/listings/$listingId/$action',
      context: context,
      idempotent: true,
    );
    return _rentalListingFromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  }

  List<MarketplaceListing> _rentalListingList(Map<String, dynamic>? data) {
    final payload = data?['data'];
    final items = payload is Map ? payload['items'] : null;
    return [
      for (final item in (items as List<dynamic>? ?? const []))
        _rentalListingFromJson(item as Map<String, dynamic>),
    ];
  }

  /// Translates the view-model's legacy listing body into the moderated
  /// contract: `subcategoryId`→`propertyType`, free-text `location`→
  /// `city`/`area`/`address`, `price`→`priceMinor`, display units→
  /// night|day|month. Fields the new model doesn't carry (email) drop
  /// silently.
  Map<String, dynamic> _toRentalListingBody(Map<String, dynamic> body) {
    final location = (body['location'] as String? ?? '').trim();
    var city = location;
    String? area;
    final comma = location.lastIndexOf(',');
    if (comma > 0) {
      area = location.substring(0, comma).trim();
      city = location.substring(comma + 1).trim();
    }
    final details = body['details'] as Map<String, dynamic>? ?? const {};
    final price = (body['price'] as num?)?.toInt() ?? 0;
    final amenities = details['amenities'] is List
        ? (details['amenities'] as List).whereType<String>().toList()
        : const <String>[];
    final rules = details['rules'] is List
        ? (details['rules'] as List).whereType<String>().toList()
        : const <String>[];
    return {
      if (body['title'] != null) 'title': body['title'],
      if (body['subcategoryId'] != null)
        'propertyType': body['subcategoryId'],
      if (body['description'] != null) 'description': body['description'],
      if (location.isNotEmpty) 'city': city,
      // Backend validates area as 2–80 chars and rejects the whole listing
      // otherwise. Map-picked or house-number-led locations often produce a
      // 1-char ("5, Gulberg") or oversized first segment — drop the optional
      // field in that case; the full text still lands in address/city.
      if (area != null && area.length >= 2 && area.length <= 80)
        'area': area,
      if (location.isNotEmpty) 'address': location,
      if (body['lat'] is num && body['lng'] is num) ...{
        'lat': body['lat'],
        'lng': body['lng'],
      },
      if (body['price'] != null) 'priceMinor': price * 100,
      if (body['priceUnit'] != null)
        'priceUnit': switch (body['priceUnit']) {
          'Per Night' || 'night' => 'night',
          'Per Day' || 'day' => 'day',
          _ => 'month',
        },
      if (amenities.isNotEmpty) 'amenities': amenities,
      if (rules.isNotEmpty) 'rules': rules,
      // Availability window + contact number are mandatory backend fields;
      // the form collects dates inside details and the contact at top level.
      if (details['availableFrom'] is String)
        'availableFrom': details['availableFrom'],
      if (details['availableTo'] is String)
        'availableTo': details['availableTo'],
      if (body['contactNumber'] is String)
        'contactNumber': body['contactNumber'],
      // Base64 photos map onto the rental schema's images field; the small
      // cover thumb travels separately so browse payloads stay light.
      if (body['photos'] is List) 'images': body['photos'],
      if (body['coverThumb'] is String) 'coverThumb': body['coverThumb'],
    };
  }

  /// Projects a `publicListing` payload onto the shared model so the
  /// existing cards/detail views need no changes.
  MarketplaceListing _rentalListingFromJson(Map<String, dynamic> json) {
    final city = json['city'] as String? ?? '';
    final area = json['area'] as String?;
    final images = json['images'] as List<dynamic>? ?? const [];
    final submittedAt = json['submittedAt'] as String?;
    return MarketplaceListing(
      listingId: json['listingId'] as String? ?? '',
      vendorId: json['vendorId'] as String? ?? '',
      vendorName: json['vendorDisplayName'] as String? ?? 'ORA Vendor',
      type: 'rental',
      categoryId: json['categoryId'] as String? ?? '',
      subcategoryId: json['propertyType'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      price: ((json['priceMinor'] as num?)?.toInt() ?? 0) ~/ 100,
      priceUnit: switch (json['priceUnit']) {
        'night' => 'Per Night',
        'day' => 'Per Day',
        _ => 'Per Month',
      },
      location: [
        if (area != null && area.isNotEmpty) area,
        if (city.isNotEmpty) city,
      ].join(', '),
      details: {
        if (json['address'] is String) 'address': json['address'],
        if (json['maxGuests'] != null) 'maxGuests': json['maxGuests'],
        if (json['bedrooms'] != null) 'bedrooms': json['bedrooms'],
        'amenities': [
          for (final a in (json['amenities'] as List<dynamic>? ?? const []))
            if (a is String) a,
        ],
        'rules': [
          for (final r in (json['rules'] as List<dynamic>? ?? const []))
            if (r is String) r,
        ],
        if (json['ratingAvg'] != null) 'ratingAvg': json['ratingAvg'],
        if (json['ratingCount'] != null) 'ratingCount': json['ratingCount'],
        if (json['rejectionReason'] != null)
          'rejectionReason': json['rejectionReason'],
        if (json['availableFrom'] is String)
          'availableFrom': json['availableFrom'],
        if (json['availableTo'] is String)
          'availableTo': json['availableTo'],
      },
      // Detail payloads carry the full base64 set; browse payloads are
      // stripped to just coverThumb — cards render exactly one cover either
      // way through the same photos list.
      photos: [
        for (final img in images)
          if (img is String)
            img
          else if (img is Map && img['path'] is String)
            img['path'] as String,
        if (images.isEmpty && json['coverThumb'] is String)
          json['coverThumb'] as String,
      ],
      contactNumber: (json['contactNumber'] as String?) ??
          (json['ownerPhone'] as String?) ??
          '',
      status: json['status'] as String? ?? 'draft',
      createdAt:
          DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      publishedAt:
          submittedAt == null ? null : DateTime.tryParse(submittedAt),
      version: (json['version'] as num?)?.toInt() ?? 1,
      available: json['available'] as bool? ?? true,
    );
  }
}
