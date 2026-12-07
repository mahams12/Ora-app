import 'package:flutter/material.dart';
import 'listing_image_cache.dart';

/// A vendor listing as served by /v1/marketplace + /v1/vendor/listings.
///
/// One unified shape across the three verticals (`service`, `rental`,
/// `cargo`): per-type extras (amenities, capacity, availability…) travel in
/// the bounded `details` map, matching the backend contract.
class MarketplaceListing {
  const MarketplaceListing({
    required this.listingId,
    required this.vendorId,
    required this.vendorName,
    required this.type,
    required this.categoryId,
    required this.subcategoryId,
    required this.title,
    required this.description,
    required this.price,
    required this.priceUnit,
    required this.location,
    required this.details,
    required this.photos,
    required this.contactNumber,
    required this.status,
    required this.createdAt,
    this.publishedAt,
    this.version = 1,
    this.available = true,
  });

  final String listingId;
  final String vendorId;
  final String vendorName;
  final String type;
  final String categoryId;
  final String subcategoryId;
  final String title;
  final String description;
  final int price;
  final String priceUnit;
  final String location;
  final Map<String, dynamic> details;
  final List<String> photos;
  final String contactNumber;
  final String status;

  /// Rental availability toggle — false means the listing stays public but
  /// is honestly marked unavailable. Always true for non-rental verticals
  /// and legacy docs.
  final bool available;
  final DateTime createdAt;
  final DateTime? publishedAt;

  /// Optimistic-concurrency counter on moderated (rental) listings —
  /// echoed back on PATCH as `expectedVersion`. Always 1 on legacy docs.
  final int version;

  factory MarketplaceListing.fromJson(Map<String, dynamic> json) {
    return MarketplaceListing(
      listingId: json['listingId'] as String,
      vendorId: json['vendorId'] as String,
      vendorName: json['vendorName'] as String? ?? 'ORA Vendor',
      type: json['type'] as String,
      categoryId: json['categoryId'] as String,
      subcategoryId: json['subcategoryId'] as String,
      title: json['title'] as String,
      description: json['description'] as String,
      price: (json['price'] as num).toInt(),
      priceUnit: json['priceUnit'] as String,
      location: json['location'] as String,
      details: (json['details'] as Map<String, dynamic>?) ?? const {},
      // Browse payloads strip full photos (detail-only) and carry the small
      // coverThumb instead — cards render exactly one cover either way
      // through the same photos list, so no UI branching is needed.
      photos:
          (json['photos'] as List<dynamic>?)?.cast<String>() ??
          [if (json['coverThumb'] is String) json['coverThumb'] as String],
      contactNumber: json['contactNumber'] as String? ?? '',
      status: json['status'] as String? ?? 'published',
      createdAt:
          DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      publishedAt: json['publishedAt'] != null
          ? DateTime.tryParse(json['publishedAt'] as String)
          : null,
      version: (json['version'] as num?)?.toInt() ?? 1,
      available: json['available'] as bool? ?? true,
    );
  }

  // ---- Per-vertical convenience accessors over `details`. ----

  String? detailString(String key) {
    final v = details[key];
    return v is String && v.isNotEmpty ? v : null;
  }

  List<String> detailList(String key) {
    final v = details[key];
    return v is List ? v.whereType<String>().toList() : const [];
  }

  String get subcategoryName => detailString('subcategoryName') ?? '';
  List<String> get amenities => detailList('amenities');
  List<String> get features => detailList('features');
  String? get availableFrom => detailString('availableFrom');
  String? get availableTo => detailString('availableTo');
  String? get timing => detailString('timing');
  String? get email => detailString('email');
  String? get capacity => detailString('capacity');
  String? get serviceArea => detailString('serviceArea');
  String? get availability => detailString('availability');
  String? get whatsappNumber => detailString('whatsappNumber');
  String get vehicleTypeName =>
      detailString('vehicleTypeName') ?? subcategoryName;

  /// 'published' = legacy model, 'active' = moderated (rental) model —
  /// both mean publicly visible.
  bool get isPublished => status == 'published' || status == 'active';
  bool get isPaused => status == 'paused';
  bool get isDraft => status == 'draft';

  String get priceLabel =>
      'Rs ${_formatRupees(price)} / ${priceUnit.replaceFirst('Per ', '').toLowerCase()}';

  String get rateLabel => priceLabel;

  /// Decodes a base64 data-URL photo for widgets (MemoryImage). Bytes come
  /// from the shared content-addressed cache so the same photo decodes once
  /// per session no matter how many widgets display it.
  static ImageProvider photoProvider(String dataUrl, {int? cacheWidth}) {
    final memory = MemoryImage(ListingImageCache.instance.sharedBytes(dataUrl));
    // Bounded decode: a card never needs the full 1280px source — decoding
    // at display size cuts both decode time and retained memory roughly
    // proportionally to the pixel count.
    if (cacheWidth != null) return ResizeImage(memory, width: cacheWidth);
    return memory;
  }

  /// Card-size cover — decoded at most 600px wide, which is generous for
  /// the largest card layout at 3x density.
  ImageProvider? get coverImage =>
      photos.isEmpty ? null : photoProvider(photos.first, cacheWidth: 600);

  static String _formatRupees(int value) {
    final digits = value.toString();
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      final fromEnd = digits.length - i;
      buffer.write(digits[i]);
      if (fromEnd > 1 && (fromEnd - 1) % 3 == 0) buffer.write(',');
    }
    return buffer.toString();
  }
}

/// One browse page — items plus the cursor for the next page. The rental
/// browse API paginates (`nextCursor`); the legacy endpoint returns
/// everything in one shot (cursor stays null).
class ListingPage {
  const ListingPage({required this.items, this.nextCursor});

  final List<MarketplaceListing> items;
  final String? nextCursor;
}

/// Customer ↔ vendor booking. `request` carries the customer's payload
/// (contact + per-type details); `quote` is the vendor's priced response.
class MarketplaceBooking {
  const MarketplaceBooking({
    required this.bookingId,
    required this.listingId,
    required this.listingTitle,
    required this.type,
    required this.vendorId,
    required this.customerId,
    required this.customerName,
    required this.status,
    required this.request,
    required this.statusHistory,
    required this.createdAt,
    this.quote,
  });

  final String bookingId;
  final String listingId;
  final String listingTitle;
  final String type;
  final String vendorId;
  final String customerId;
  final String customerName;
  final String status;
  final Map<String, dynamic> request;
  final List<BookingStatusEvent> statusHistory;
  final DateTime createdAt;
  final BookingQuote? quote;

  factory MarketplaceBooking.fromJson(Map<String, dynamic> json) {
    return MarketplaceBooking(
      bookingId: json['bookingId'] as String,
      listingId: json['listingId'] as String,
      listingTitle: json['listingTitle'] as String? ?? '',
      type: json['type'] as String,
      vendorId: json['vendorId'] as String,
      customerId: json['customerId'] as String,
      customerName: json['customerName'] as String? ?? '',
      status: json['status'] as String,
      request: (json['request'] as Map<String, dynamic>?) ?? const {},
      statusHistory: [
        for (final e in (json['statusHistory'] as List<dynamic>? ?? const []))
          BookingStatusEvent.fromJson(e as Map<String, dynamic>),
      ],
      createdAt:
          DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      quote: json['quote'] != null
          ? BookingQuote.fromJson(json['quote'] as Map<String, dynamic>)
          : null,
    );
  }

  String? requestString(String key) {
    final v = request[key];
    return v is String && v.isNotEmpty ? v : null;
  }

  Map<String, dynamic> get requestDetails {
    final d = request['details'];
    return d is Map<String, dynamic> ? d : request;
  }

  bool get isTerminal =>
      status == 'completed' || status == 'rejected' || status == 'cancelled';
}

class BookingStatusEvent {
  const BookingStatusEvent({required this.status, required this.at, this.note});

  final String status;
  final DateTime at;
  final String? note;

  factory BookingStatusEvent.fromJson(Map<String, dynamic> json) {
    return BookingStatusEvent(
      status: json['status'] as String,
      at:
          DateTime.tryParse(json['at'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      note: json['note'] as String?,
    );
  }
}

class BookingQuote {
  const BookingQuote({required this.amount, this.note});

  final int amount;
  final String? note;

  factory BookingQuote.fromJson(Map<String, dynamic> json) {
    return BookingQuote(
      amount: (json['amount'] as num).toInt(),
      note: json['note'] as String?,
    );
  }

  String get label => 'Rs ${MarketplaceListing._formatRupees(amount)}';
}

/// STEP 6 — a `rentalBookings` doc projected for the app. Lifecycle:
/// requested → accepted → confirmed → completed (declined/cancelled are
/// terminal). Nights and totals are server-computed — the client never
/// trusts its own math for billing.
class RentalBooking {
  const RentalBooking({
    required this.bookingId,
    required this.listingId,
    required this.listingTitle,
    required this.vendorId,
    required this.guestUid,
    required this.guestName,
    required this.checkIn,
    required this.checkOut,
    required this.nights,
    required this.guests,
    required this.priceSnapshot,
    required this.city,
    required this.propertyType,
    required this.status,
    required this.statusHistory,
    required this.expiresAt,
    required this.createdAt,
    this.guestNote,
    this.version = 1,
  });

  final String bookingId;
  final String listingId;
  final String listingTitle;
  final String vendorId;
  final String guestUid;
  final String guestName;
  final String checkIn;
  final String checkOut;
  final int nights;
  final int guests;
  final RentalPriceSnapshot priceSnapshot;
  final String city;
  final String propertyType;
  final String status;
  final List<BookingStatusEvent> statusHistory;
  final DateTime expiresAt;
  final DateTime createdAt;
  final String? guestNote;
  final int version;

  factory RentalBooking.fromJson(Map<String, dynamic> json) {
    return RentalBooking(
      bookingId: json['bookingId'] as String,
      listingId: json['listingId'] as String? ?? '',
      listingTitle: json['listingTitle'] as String? ?? '',
      vendorId: json['vendorId'] as String? ?? '',
      guestUid: json['guestUid'] as String? ?? '',
      guestName: json['guestName'] as String? ?? '',
      checkIn: json['checkIn'] as String? ?? '',
      checkOut: json['checkOut'] as String? ?? '',
      nights: (json['nights'] as num?)?.toInt() ?? 0,
      guests: (json['guests'] as num?)?.toInt() ?? 0,
      priceSnapshot: RentalPriceSnapshot.fromJson(
        (json['priceSnapshot'] as Map<String, dynamic>?) ?? const {},
      ),
      city: json['city'] as String? ?? '',
      propertyType: json['propertyType'] as String? ?? '',
      status: json['status'] as String? ?? 'requested',
      statusHistory: [
        for (final e in (json['statusHistory'] as List<dynamic>? ?? const []))
          BookingStatusEvent.fromJson(e as Map<String, dynamic>),
      ],
      expiresAt:
          DateTime.tryParse(json['expiresAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      createdAt:
          DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      guestNote: json['guestNote'] as String?,
      version: (json['version'] as num?)?.toInt() ?? 1,
    );
  }

  bool get isTerminal =>
      status == 'completed' || status == 'declined' || status == 'cancelled';

  /// `accepted`/`requested` requests that outlived their 72h window.
  bool get isExpired =>
      (status == 'requested' || status == 'accepted') &&
      DateTime.now().isAfter(expiresAt);

  String get stayLabel =>
      '$checkIn → $checkOut · $nights '
      '${nights == 1 ? 'night' : 'nights'} · $guests '
      '${guests == 1 ? 'guest' : 'guests'}';
}

class RentalPriceSnapshot {
  const RentalPriceSnapshot({
    required this.priceMinor,
    required this.priceUnit,
    required this.currency,
    required this.units,
    required this.totalMinor,
  });

  final int priceMinor;
  final String priceUnit;
  final String currency;
  final int units;
  final int totalMinor;

  factory RentalPriceSnapshot.fromJson(Map<String, dynamic> json) {
    return RentalPriceSnapshot(
      priceMinor: (json['priceMinor'] as num?)?.toInt() ?? 0,
      priceUnit: json['priceUnit'] as String? ?? 'night',
      currency: json['currency'] as String? ?? 'PKR',
      units: (json['units'] as num?)?.toInt() ?? 0,
      totalMinor: (json['totalMinor'] as num?)?.toInt() ?? 0,
    );
  }

  String get unitLabel => switch (priceUnit) {
    'night' => 'night',
    'day' => 'day',
    _ => 'month',
  };

  String get totalLabel =>
      'Rs ${MarketplaceListing._formatRupees(totalMinor ~/ 100)}';

  String get rateLabel =>
      'Rs ${MarketplaceListing._formatRupees(priceMinor ~/ 100)} / $unitLabel';
}

/// A `marketplaceInquiries` thread summary.
class InquiryThread {
  const InquiryThread({
    required this.threadId,
    required this.listingId,
    required this.listingTitle,
    required this.vendorId,
    required this.guestUid,
    required this.guestName,
    required this.messageCount,
    required this.lastMessageAt,
    required this.lastMessageBy,
    required this.createdAt,
  });

  final String threadId;
  final String listingId;
  final String listingTitle;
  final String vendorId;
  final String guestUid;
  final String guestName;
  final int messageCount;
  final DateTime lastMessageAt;
  final String lastMessageBy;
  final DateTime createdAt;

  factory InquiryThread.fromJson(Map<String, dynamic> json) {
    return InquiryThread(
      threadId: json['threadId'] as String,
      listingId: json['listingId'] as String? ?? '',
      listingTitle: json['listingTitle'] as String? ?? '',
      vendorId: json['vendorId'] as String? ?? '',
      guestUid: json['guestUid'] as String? ?? '',
      guestName: json['guestName'] as String? ?? '',
      messageCount: (json['messageCount'] as num?)?.toInt() ?? 0,
      lastMessageAt:
          DateTime.tryParse(json['lastMessageAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      lastMessageBy: json['lastMessageBy'] as String? ?? '',
      createdAt:
          DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
    );
  }
}

class InquiryMessage {
  const InquiryMessage({
    required this.messageId,
    required this.senderUid,
    required this.body,
    required this.sentAt,
  });

  final String messageId;
  final String senderUid;
  final String body;
  final DateTime sentAt;

  factory InquiryMessage.fromJson(Map<String, dynamic> json) {
    return InquiryMessage(
      messageId: json['messageId'] as String? ?? '',
      senderUid: json['senderUid'] as String? ?? '',
      body: json['body'] as String? ?? '',
      sentAt:
          DateTime.tryParse(json['sentAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
    );
  }
}
