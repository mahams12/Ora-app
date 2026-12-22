/// One hearted marketplace listing — persisted locally per account so the
/// Saved screen survives restarts without a backend sync (v1 contract).
enum SavedListingKind { rental, service }

class SavedListing {
  const SavedListing({
    required this.kind,
    required this.listingId,
    required this.title,
    required this.priceLabel,
    this.vendorName,
    this.imageSource,
    required this.savedAt,
  });

  final SavedListingKind kind;
  final String listingId;
  final String title;

  /// Display-ready price, e.g. "PKR 65,000 / month" or "PKR 2,500 / job".
  final String priceLabel;
  final String? vendorName;

  /// Photo source accepted by OraListingImage (data URL or http).
  final String? imageSource;
  final DateTime savedAt;

  /// Stable identity for membership checks and selection deletes.
  String get key => '${kind.name}:$listingId';

  Map<String, dynamic> toJson() => {
        'kind': kind.name,
        'listingId': listingId,
        'title': title,
        'priceLabel': priceLabel,
        'vendorName': vendorName,
        'imageSource': imageSource,
        'savedAt': savedAt.toIso8601String(),
      };

  static SavedListing? tryFromJson(Object? raw) {
    if (raw is! Map) return null;
    final kind = switch (raw['kind']) {
      'rental' => SavedListingKind.rental,
      'service' => SavedListingKind.service,
      _ => null,
    };
    final id = raw['listingId'];
    final title = raw['title'];
    final price = raw['priceLabel'];
    final savedAtRaw = raw['savedAt'];
    if (kind == null || id is! String || title is! String || price is! String) {
      return null;
    }
    return SavedListing(
      kind: kind,
      listingId: id,
      title: title,
      priceLabel: price,
      vendorName: raw['vendorName'] as String?,
      imageSource: raw['imageSource'] as String?,
      savedAt: savedAtRaw is String
          ? (DateTime.tryParse(savedAtRaw) ?? DateTime.fromMillisecondsSinceEpoch(0))
          : DateTime.fromMillisecondsSinceEpoch(0),
    );
  }
}
