// Models for the independent services marketplace module
// (/v1/marketplace/services/*). Structurally parallel to rental but fully
// separate — services state never shares rental collections or contracts.

class ServiceListing {
  const ServiceListing({
    required this.listingId,
    required this.vendorId,
    required this.status,
    required this.title,
    required this.categoryId,
    required this.subcategoryId,
    required this.description,
    required this.city,
    required this.priceMinor,
    required this.currency,
    required this.priceUnit,
    required this.features,
    required this.images,
    required this.ratingAvg,
    required this.ratingCount,
    required this.available,
    required this.version,
    this.vendorDisplayName,
    this.area,
    this.address,
    this.timing,
    this.coverThumb,
    this.availableFrom,
    this.availableTo,
    this.contactNumber,
    this.ownerPhone,
    this.imageCount = 0,
    this.pendingEdit,
    this.pendingEditAt,
    this.editRejectionReason,
    this.rejectionReason,
    this.suspensionReason,
    this.createdAt,
    this.updatedAt,
  });

  final String listingId;
  final String vendorId;
  final String? vendorDisplayName;
  final String status;
  final String title;
  final String categoryId;
  final String subcategoryId;
  final String description;
  final String city;
  final String? area;
  final String? address;
  final int priceMinor;
  final String currency;
  final String priceUnit;
  final List<String> features;
  final String? timing;
  final List<String> images;
  final String? coverThumb;
  final String? availableFrom;
  final String? availableTo;

  /// Detail-only contact disclosures — browse payloads never carry these.
  final String? contactNumber;
  final String? ownerPhone;

  final double ratingAvg;
  final int ratingCount;
  final bool available;
  final int version;
  final int imageCount;

  /// Owner/admin-only moderated-edit state — null for customers.
  final Map<String, dynamic>? pendingEdit;
  final String? pendingEditAt;
  final String? editRejectionReason;
  final String? rejectionReason;
  final String? suspensionReason;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  bool get hasPendingEdit => pendingEdit != null;

  /// Price in whole rupees for display.
  int get priceRupees => (priceMinor / 100).round();

  factory ServiceListing.fromJson(Map<String, dynamic> json) {
    return ServiceListing(
      listingId: json['listingId'] as String,
      vendorId: json['vendorId'] as String,
      vendorDisplayName: json['vendorDisplayName'] as String?,
      status: json['status'] as String? ?? 'draft',
      title: json['title'] as String? ?? '',
      categoryId: json['categoryId'] as String? ?? '',
      subcategoryId: json['subcategoryId'] as String? ?? '',
      description: json['description'] as String? ?? '',
      city: json['city'] as String? ?? '',
      area: json['area'] as String?,
      address: json['address'] as String?,
      priceMinor: (json['priceMinor'] as num?)?.toInt() ?? 0,
      currency: json['currency'] as String? ?? 'PKR',
      priceUnit: json['priceUnit'] as String? ?? 'job',
      features:
          (json['features'] as List<dynamic>?)?.cast<String>() ?? const [],
      timing: json['timing'] as String?,
      images: (json['images'] as List<dynamic>?)?.cast<String>() ?? const [],
      coverThumb: json['coverThumb'] as String?,
      availableFrom: json['availableFrom'] as String?,
      availableTo: json['availableTo'] as String?,
      contactNumber: json['contactNumber'] as String?,
      ownerPhone: json['ownerPhone'] as String?,
      ratingAvg: (json['ratingAvg'] as num?)?.toDouble() ?? 0,
      ratingCount: (json['ratingCount'] as num?)?.toInt() ?? 0,
      available: json['available'] as bool? ?? true,
      version: (json['version'] as num?)?.toInt() ?? 1,
      imageCount: (json['imageCount'] as num?)?.toInt() ?? 0,
      pendingEdit: json['pendingEdit'] as Map<String, dynamic>?,
      pendingEditAt: json['pendingEditAt'] as String?,
      editRejectionReason: json['editRejectionReason'] as String?,
      rejectionReason: json['rejectionReason'] as String?,
      suspensionReason: json['suspensionReason'] as String?,
      createdAt: DateTime.tryParse(json['createdAt'] as String? ?? ''),
      updatedAt: DateTime.tryParse(json['updatedAt'] as String? ?? ''),
    );
  }
}

class ServiceProviderProfile {
  const ServiceProviderProfile({
    required this.vendorId,
    required this.displayName,
    required this.approvedCategories,
    required this.ratingAvg,
    required this.ratingCount,
    required this.completedJobs,
    this.businessName,
    this.city,
    this.serviceAreas = const [],
    this.memberSince,
  });

  final String vendorId;
  final String? displayName;
  final String? businessName;
  final String? city;
  final List<String> serviceAreas;
  final List<String> approvedCategories;
  final double ratingAvg;
  final int ratingCount;
  final int completedJobs;
  final DateTime? memberSince;

  factory ServiceProviderProfile.fromJson(Map<String, dynamic> json) {
    return ServiceProviderProfile(
      vendorId: json['vendorId'] as String,
      displayName: json['displayName'] as String?,
      businessName: json['businessName'] as String?,
      city: json['city'] as String?,
      serviceAreas:
          (json['serviceAreas'] as List<dynamic>?)?.cast<String>() ?? const [],
      approvedCategories:
          (json['approvedCategories'] as List<dynamic>?)?.cast<String>() ??
              const [],
      ratingAvg: (json['ratingAvg'] as num?)?.toDouble() ?? 0,
      ratingCount: (json['ratingCount'] as num?)?.toInt() ?? 0,
      completedJobs: (json['completedJobs'] as num?)?.toInt() ?? 0,
      memberSince: DateTime.tryParse(json['memberSince'] as String? ?? ''),
    );
  }
}

class ServiceInquiryThread {
  const ServiceInquiryThread({
    required this.threadId,
    required this.listingId,
    required this.listingTitle,
    required this.vendorId,
    this.vendorDisplayName,
    required this.guestUid,
    required this.guestName,
    required this.messageCount,
    this.lastMessageAt,
    this.lastMessageBy,
    this.customerConfirmedAt,
    this.providerConfirmedAt,
    this.completionConfirmedAt,
  });

  final String threadId;
  final String listingId;
  final String listingTitle;
  final String vendorId;
  final String? vendorDisplayName;
  final String guestUid;
  final String guestName;
  final int messageCount;
  final String? lastMessageAt;
  final String? lastMessageBy;

  /// The completion handshake — both parties must confirm in-chat before
  /// either side of the interaction can be reviewed.
  final String? customerConfirmedAt;
  final String? providerConfirmedAt;
  final String? completionConfirmedAt;

  bool get completionVerified => completionConfirmedAt != null;

  factory ServiceInquiryThread.fromJson(Map<String, dynamic> json) {
    return ServiceInquiryThread(
      threadId: json['threadId'] as String,
      listingId: json['listingId'] as String? ?? '',
      listingTitle: json['listingTitle'] as String? ?? '',
      vendorId: json['vendorId'] as String? ?? '',
      vendorDisplayName: json['vendorDisplayName'] as String?,
      guestUid: json['guestUid'] as String? ?? '',
      guestName: json['guestName'] as String? ?? '',
      messageCount: (json['messageCount'] as num?)?.toInt() ?? 0,
      lastMessageAt: json['lastMessageAt'] as String?,
      lastMessageBy: json['lastMessageBy'] as String?,
      customerConfirmedAt: json['customerConfirmedAt'] as String?,
      providerConfirmedAt: json['providerConfirmedAt'] as String?,
      completionConfirmedAt: json['completionConfirmedAt'] as String?,
    );
  }
}

class ServiceInquiryMessage {
  const ServiceInquiryMessage({
    required this.messageId,
    required this.senderUid,
    required this.body,
    required this.sentAt,
  });

  final String messageId;
  final String senderUid;
  final String body;
  final String sentAt;

  factory ServiceInquiryMessage.fromJson(Map<String, dynamic> json) {
    return ServiceInquiryMessage(
      messageId: json['messageId'] as String,
      senderUid: json['senderUid'] as String? ?? '',
      body: json['body'] as String? ?? '',
      sentAt: json['sentAt'] as String? ?? '',
    );
  }
}

class ServiceReview {
  const ServiceReview({
    required this.reviewId,
    required this.targetType,
    required this.rating,
    this.text,
    this.customerName,
    this.createdAt,
  });

  final String reviewId;
  final String targetType;
  final int rating;
  final String? text;
  final String? customerName;
  final String? createdAt;

  factory ServiceReview.fromJson(Map<String, dynamic> json) {
    return ServiceReview(
      reviewId: json['reviewId'] as String,
      targetType: json['targetType'] as String? ?? 'listing',
      rating: (json['rating'] as num?)?.toInt() ?? 0,
      text: json['text'] as String?,
      customerName: json['customerName'] as String?,
      createdAt: json['createdAt'] as String?,
    );
  }
}

class ReviewableInteraction {
  const ReviewableInteraction({
    required this.threadId,
    required this.listingId,
    required this.listingTitle,
    required this.vendorId,
    required this.listingReviewed,
    required this.providerReviewed,
  });

  final String threadId;
  final String listingId;
  final String listingTitle;
  final String vendorId;
  final bool listingReviewed;
  final bool providerReviewed;

  bool get fullyReviewed => listingReviewed && providerReviewed;

  factory ReviewableInteraction.fromJson(Map<String, dynamic> json) {
    return ReviewableInteraction(
      threadId: json['threadId'] as String,
      listingId: json['listingId'] as String? ?? '',
      listingTitle: json['listingTitle'] as String? ?? '',
      vendorId: json['vendorId'] as String? ?? '',
      listingReviewed: json['listingReviewed'] as bool? ?? false,
      providerReviewed: json['providerReviewed'] as bool? ?? false,
    );
  }
}

class ServiceCategoryRequest {
  const ServiceCategoryRequest({
    required this.requestId,
    required this.categoryIds,
    required this.status,
    this.rejectionReason,
    required this.version,
  });

  final String requestId;
  final List<String> categoryIds;
  final String status;
  final String? rejectionReason;
  final int version;

  factory ServiceCategoryRequest.fromJson(Map<String, dynamic> json) {
    return ServiceCategoryRequest(
      requestId: json['requestId'] as String,
      categoryIds:
          (json['categoryIds'] as List<dynamic>?)?.cast<String>() ?? const [],
      status: json['status'] as String? ?? 'pending',
      rejectionReason: json['rejectionReason'] as String?,
      version: (json['version'] as num?)?.toInt() ?? 1,
    );
  }
}
