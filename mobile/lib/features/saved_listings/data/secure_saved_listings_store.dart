import 'dart:convert';

import '../../../core/storage/secure_storage.dart';
import '../domain/saved_listing.dart';

/// SecureStorage-backed Saved-listings persistence — same uid-scoped,
/// durable contract as [SecurePassengerPlacesStore] (wiped on logout).
class SecureSavedListingsStore {
  SecureSavedListingsStore(this._storage);

  final SecureStorage _storage;

  static const _version = 'v1';

  String _key(String uid) => 'ora.saved_listings.$_version.$uid';

  Future<List<SavedListing>> load({required String uid}) async {
    final raw = await _storage.read(key: _key(uid));
    if (raw == null) return const [];
    try {
      final parsed = jsonDecode(raw);
      if (parsed is! List) return const [];
      return [
        for (final item in parsed)
          if (SavedListing.tryFromJson(item) case final entry?) entry,
      ];
    } on FormatException {
      return const [];
    }
  }

  Future<void> write({required String uid, required List<SavedListing> items}) {
    return _storage.write(
      key: _key(uid),
      value: jsonEncode(items.map((e) => e.toJson()).toList()),
    );
  }
}
