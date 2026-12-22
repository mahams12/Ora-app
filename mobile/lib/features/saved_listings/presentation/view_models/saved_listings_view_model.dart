import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../marketplace/data/services_models.dart';
import '../../../marketplace/rental/presentation/views/rental_property_detail_view.dart';
import '../../domain/saved_listing.dart';

/// UID-scoped Saved-listings state — mirrors the passenger_places pattern:
/// watches [sessionUserProfileProvider] so a logout/login reloads the right
/// account's list and SecureStorage is wiped with the rest of the session.
final savedListingsProvider =
    AsyncNotifierProvider<SavedListingsNotifier, List<SavedListing>>(
  SavedListingsNotifier.new,
);

class SavedListingsNotifier extends AsyncNotifier<List<SavedListing>> {
  String? get _uid => ref.read(sessionUserProfileProvider)?.uid;

  @override
  Future<List<SavedListing>> build() async {
    final uid = ref.watch(sessionUserProfileProvider)?.uid;
    if (uid == null) return const [];
    return ref.read(savedListingsStoreProvider).load(uid: uid);
  }

  /// True while `key` is hearted — read off [savedListingsProvider]'s value
  /// so detail pages get live updates without an extra watch of this class.
  static bool isSaved(List<SavedListing>? items, String key) =>
      items?.any((e) => e.key == key) ?? false;

  /// Toggle from the rental detail model — stores display fields so the
  /// Saved card renders instantly, and the id so a tap can re-fetch the
  /// full listing for the detail page.
  Future<bool> toggleRental({
    required String listingId,
    required RentalPropertyDetailModel model,
  }) {
    return _toggle(
      SavedListing(
        kind: SavedListingKind.rental,
        listingId: listingId,
        title: model.title,
        priceLabel: [
          model.priceLabel ?? '',
          if (model.priceUnitLabel != null) model.priceUnitLabel!,
        ].join(' ').trim(),
        vendorName: model.hostName,
        imageSource: model.galleryPhotoSources.isNotEmpty
            ? model.galleryPhotoSources.first
            : null,
        savedAt: DateTime.now(),
      ),
    );
  }

  Future<bool> toggleService(ServiceListing listing) {
    return _toggle(
      SavedListing(
        kind: SavedListingKind.service,
        listingId: listing.listingId,
        title: listing.title,
        priceLabel: 'PKR ${listing.priceRupees} / ${listing.priceUnit}',
        vendorName: listing.vendorDisplayName,
        imageSource: listing.coverThumb ??
            (listing.images.isNotEmpty ? listing.images.first : null),
        savedAt: DateTime.now(),
      ),
    );
  }

  /// Returns true when the entry was ADDED (for the snackbar copy).
  Future<bool> _toggle(SavedListing entry) async {
    final uid = _uid;
    if (uid == null) return false;
    final current = List<SavedListing>.from(state.valueOrNull ?? const []);
    final existing = current.indexWhere((e) => e.key == entry.key);
    if (existing >= 0) {
      current.removeAt(existing);
    } else {
      current.insert(0, entry); // newest first
    }
    state = AsyncData(List.unmodifiable(current));
    await ref.read(savedListingsStoreProvider).write(uid: uid, items: current);
    return existing < 0;
  }

  Future<void> removeKeys(Set<String> keys) async {
    final uid = _uid;
    if (uid == null || keys.isEmpty) return;
    final remaining = [
      for (final e in state.valueOrNull ?? const <SavedListing>[])
        if (!keys.contains(e.key)) e,
    ];
    state = AsyncData(List.unmodifiable(remaining));
    await ref.read(savedListingsStoreProvider).write(uid: uid, items: remaining);
  }
}
