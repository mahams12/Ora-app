import 'dart:async';
import 'dart:io';
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_bottom_sheet.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../saved_listings/presentation/view_models/saved_listings_view_model.dart';
import '../../../data/listing_image_cache.dart';
import '../../../data/marketplace_providers.dart';
import 'rental_chat_view.dart';
import '../../../data/marketplace_models.dart';
import '../../../shared/widgets/ora_listing_image.dart';

/// Opens the property detail for a moderated rental listing. Shared by the
/// home "near you" strip and the category browse list.
void openVendorRentalProperty(
  BuildContext context,
  MarketplaceListing listing, {
  String? subcategoryName,
}) {
  // priceLabel is "Rs 85,000 / month" — split so the header can style the
  // amount and unit separately like the reference design.
  final priceParts = listing.priceLabel.split(' / ');
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => RentalPropertyDetailView(
        listingId: listing.listingId,
        model: RentalPropertyDetailModel(
          title: listing.title,
          location: listing.location,
          galleryImages: [
            for (final photo in listing.photos) _safePhotoProvider(photo),
          ].whereType<ImageProvider>().toList(),
          galleryPhotoSources: List.unmodifiable(listing.photos),
          description: listing.description,
          address: listing.detailString('address') ?? listing.location,
          categoryLabel: _humanizeSlug(listing.categoryId),
          propertyTypeLabel:
              subcategoryName ?? _humanizeSlug(listing.subcategoryId),
          bedrooms: (listing.details['bedrooms'] as num?)?.toInt(),
          maxGuests: (listing.details['maxGuests'] as num?)?.toInt(),
          amenities: listing.amenities,
          rules: listing.detailList('rules'),
          priceLabel: priceParts.first,
          priceUnitLabel: priceParts.length > 1 ? '/ ${priceParts[1]}' : null,
          priceBreakdown: RentalPriceBreakdown(
            lines: [
              RentalPriceLine(
                label: 'Rent (${listing.priceUnit.toLowerCase()})',
                amount: listing.priceLabel,
              ),
            ],
            total: listing.priceLabel,
          ),
          availability: 'Contact the host for availability',
          available: listing.available,
          hostName: listing.vendorName,
          hostVerified: true,
          rating: (listing.details['ratingAvg'] as num?)?.toDouble(),
          reviewCount: (listing.details['ratingCount'] as num?)?.toInt(),
          // Contact-only marketplace: the host's verified account phone is
          // the direct contact channel (OLX-style). Empty when the host has
          // no number on file — the call CTA then hides honestly.
          contactPhone: listing.contactNumber,
        ),
      ),
    ),
  );
}

/// Accepts data-URL photos (legacy codec) and future http(s) image URLs —
/// anything else yields a graceful placeholder instead of a decode crash.
ImageProvider? _safePhotoProvider(String path) {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return NetworkImage(path);
  }
  if (path.startsWith('data:')) {
    try {
      return MarketplaceListing.photoProvider(path);
    } catch (_) {
      return null;
    }
  }
  return null;
}

String _humanizeSlug(String slug) {
  if (slug.isEmpty) return '';
  return slug
      .split(RegExp('[_-]+'))
      .map((p) => p.isEmpty ? p : '${p[0].toUpperCase()}${p.substring(1)}')
      .join(' ');
}

class RentalPropertyDetailModel {
  RentalPropertyDetailModel({
    required this.title,
    this.location,
    this.categoryLabel,
    this.propertyTypeLabel,
    this.bedrooms,
    this.maxGuests,
    List<String> galleryAssetPaths = const [],
    List<String> galleryFilePaths = const [],
    List<ImageProvider> galleryImages = const [],
    List<String> galleryPhotoSources = const [],
    this.description,
    this.address,
    List<String> amenities = const [],
    List<String> rules = const [],
    this.priceLabel,
    this.priceUnitLabel,
    this.priceBreakdown,
    this.availability,
    this.hostName,
    this.hostVerified,
    this.rating,
    this.reviewCount,
    this.contactPhone,
    this.available = true,
    List<RentalPropertyReview> reviews = const [],
  }) : galleryAssetPaths = List.unmodifiable(galleryAssetPaths),
       galleryFilePaths = List.unmodifiable(galleryFilePaths),
       galleryImages = List.unmodifiable(galleryImages),
       galleryPhotoSources = List.unmodifiable(galleryPhotoSources),
       amenities = List.unmodifiable(amenities),
       rules = List.unmodifiable(rules),
       reviews = List.unmodifiable(reviews);

  final String title;

  /// "Area, City" for the header location line.
  final String? location;
  final String? categoryLabel;
  final String? propertyTypeLabel;
  final int? bedrooms;
  final int? maxGuests;
  final List<String> galleryAssetPaths;

  /// Vendor-posted photo files — appended after [galleryAssetPaths] in
  /// the gallery since real listings ship device files, not assets.
  final List<String> galleryFilePaths;

  /// Listing photos (data-URL → `MemoryImage`, URL → `NetworkImage`) —
  /// rendered first in the gallery for API-backed listings.
  final List<ImageProvider> galleryImages;

  /// Raw photo sources (data URLs / http URLs) parallel to [galleryImages] —
  /// the gallery renders these through the shared LRU disk cache widget so
  /// photos are decoded once and reused across screens and sessions.
  final List<String> galleryPhotoSources;
  final String? description;
  final String? address;
  final List<String> amenities;
  final List<String> rules;

  /// Header price, e.g. "Rs 85,000".
  final String? priceLabel;

  /// Header unit suffix, e.g. "/ month".
  final String? priceUnitLabel;
  final RentalPriceBreakdown? priceBreakdown;
  final String? availability;
  final String? hostName;
  final bool? hostVerified;
  final double? rating;
  final int? reviewCount;

  /// Host's verified account phone — the direct contact channel. Null or
  /// empty when the host has no number on file.
  final String? contactPhone;

  /// Vendor availability toggle — false marks the listing visibly
  /// unavailable without hiding it. Defaults to available.
  final bool available;
  final List<RentalPropertyReview> reviews;
}

class RentalPriceBreakdown {
  const RentalPriceBreakdown({required this.lines, required this.total});

  final List<RentalPriceLine> lines;
  final String total;
}

class RentalPriceLine {
  const RentalPriceLine({required this.label, required this.amount});

  final String label;
  final String amount;
}

class RentalPropertyReview {
  const RentalPropertyReview({
    required this.author,
    required this.comment,
    this.rating,
  });

  final String author;
  final String comment;
  final double? rating;
}

class RentalPropertyDetailView extends ConsumerStatefulWidget {
  const RentalPropertyDetailView({
    required this.model,
    super.key,
    this.previewBannerLabel,
    this.listingId,
  });

  final RentalPropertyDetailModel model;
  final String? previewBannerLabel;

  /// When set, the full listing detail is fetched in the background — the
  /// browse-list payload carries no `ownerPhone`, so the call CTA upgrades
  /// to the host's number once the detail arrives.
  final String? listingId;

  @override
  ConsumerState<RentalPropertyDetailView> createState() =>
      _RentalPropertyDetailViewState();
}

enum _DetailTab { about, amenities, rules }

class _RentalPropertyDetailViewState
    extends ConsumerState<RentalPropertyDetailView> {
  final _galleryController = PageController();
  var _galleryPage = 0;
  var _aboutExpanded = false;
  var _tab = _DetailTab.about;
  String? _fetchedPhone;
  bool? _fetchedAvailable;
  List<String>? _fetchedPhotos;

  RentalPropertyDetailModel get model => widget.model;

  /// Persisted-heart state — watches the uid-scoped saved listings store so
  /// the heart reflects the Saved screen instantly in both directions.
  bool get _saved {
    final id = widget.listingId;
    if (id == null) return false;
    return SavedListingsNotifier.isSaved(
      ref.watch(savedListingsProvider).valueOrNull,
      'rental:$id',
    );
  }

  void _toggleSaved() {
    final id = widget.listingId;
    if (id == null) return; // preview mode — nothing to persist
    unawaited(
      ref
          .read(savedListingsProvider.notifier)
          .toggleRental(listingId: id, model: widget.model)
          .then((added) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              added
                  ? 'Saved — find it in the sidebar under Saved'
                  : 'Removed from Saved',
            ),
          ),
        );
      }),
    );
  }

  /// Photo sources actually rendered: browse cards carry only the cover
  /// thumb (full images are stripped from list payloads server-side), so
  /// the background detail fetch replaces them with the complete set once
  /// it arrives.
  List<String> get _photoSources {
    final fetched = _fetchedPhotos;
    if (fetched != null && fetched.isNotEmpty) return fetched;
    return model.galleryPhotoSources;
  }

  /// Best-known contact number: the background detail fetch wins over the
  /// browse-card payload once it arrives.
  String get _contactPhone =>
      (_fetchedPhone ?? widget.model.contactPhone)?.trim() ?? '';

  @override
  void initState() {
    super.initState();
    final listingId = widget.listingId;
    if (listingId == null) return;
    // Browse cards carry no ownerPhone — fetch the detail so the call CTA
    // shows the host's verified number. Failure degrades gracefully to the
    // card's data (honest empty state if no number).
    Future.microtask(() async {
      try {
        final api = ref.read(marketplaceApiProvider);
        final ctx = ref.read(apiClientProvider).newContext();
        final detail = await api.getPublishedListing(
          listingId: listingId,
          type: 'rental',
          context: ctx,
        );
        if (mounted) {
          setState(() {
            if (detail.contactNumber.trim().isNotEmpty) {
              _fetchedPhone = detail.contactNumber;
            }
            _fetchedAvailable = detail.available;
            if (detail.photos.isNotEmpty) {
              _fetchedPhotos = detail.photos;
              if (_galleryPage >= detail.photos.length) _galleryPage = 0;
            }
          });
        }
      } catch (_) {
        // Offline or detail unavailable — the card model still renders.
      }
    });
  }

  /// First gallery segment length — string sources (cache-backed) and
  /// ImageProviders are parallel representations of the same photos for
  /// API-backed listings; tests and previews may supply providers alone.
  int get _galleryPhotoCount =>
      _photoSources.length > model.galleryImages.length
      ? _photoSources.length
      : model.galleryImages.length;

  int get _galleryCount =>
      _galleryPhotoCount +
      model.galleryAssetPaths.length +
      model.galleryFilePaths.length;

  bool get _hasRating =>
      model.rating != null &&
      model.reviewCount != null &&
      model.reviewCount! > 0;

  @override
  void dispose() {
    _galleryController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Column(
        children: [
          if (widget.previewBannerLabel != null)
            MaterialBanner(
              content: Text(widget.previewBannerLabel!),
              leading: const Icon(Icons.info_outline_rounded),
              actions: const [SizedBox.shrink()],
            ),
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                _gallery(),
                Transform.translate(
                  offset: const Offset(0, -OraSpacing.lg),
                  child: _sheet(),
                ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(
          OraSpacing.md,
          0,
          OraSpacing.md,
          OraSpacing.md,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Expanded(child: _chatButton()),
                const SizedBox(width: OraSpacing.sm),
                Expanded(child: _callButton()),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Contact-only marketplace: a single direct-call CTA showing the host's
  /// verified number (OLX-style). Launches the native SIM dialer — no
  /// in-app booking, payment or reservation. Honest empty state when the
  /// host has no number on file.
  Widget _callButton() {
    final phone = _contactPhone;
    if (phone.isEmpty) {
      return const OraButton(
        label: 'No contact number',
        onPressed: null,
        leadingIcon: Icons.phone_disabled_rounded,
      );
    }
    // The number itself is displayed OLX-style on the host card above;
    // the half-width parallel bar only carries the action label.
    return OraButton(
      label: 'Call',
      leadingIcon: Icons.phone_rounded,
      foregroundColor: OraColors.textPrimary,
      onPressed: () => launchUrl(Uri(scheme: 'tel', path: phone)),
    );
  }

  // ── Hero gallery ────────────────────────────────────────────────────────

  Widget _gallery() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        OraSpacing.xs,
        OraSpacing.xs,
        OraSpacing.xs,
        0,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(OraRadius.xxl),
        child: SizedBox(
          height: 300,
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (_galleryCount == 0)
                const _GalleryEmpty()
              else
                PageView.builder(
                  controller: _galleryController,
                  itemCount: _galleryCount,
                  onPageChanged: (i) {
                    setState(() => _galleryPage = i);
                    // Bounded prefetch: warm ONLY the next photo's bytes so
                    // the following swipe is instant — never the whole set.
                    final next = i + 1;
                    if (next < _photoSources.length) {
                      unawaited(
                        ListingImageCache.instance.bytesFor(
                          _photoSources[next],
                        ),
                      );
                    }
                  },
                  itemBuilder: _galleryPageItem,
                ),
              // Readability scrim at the top for the floating buttons.
              const Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: 110,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [OraColors.photoScrim, Colors.transparent],
                    ),
                  ),
                ),
              ),
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: OraSpacing.sm,
                      vertical: OraSpacing.xs,
                    ),
                    child: Row(
                      children: [
                        _circleButton(
                          icon: Icons.arrow_back_ios_new_rounded,
                          onTap: () => Navigator.of(context).maybePop(),
                          semantic: 'Back',
                        ),
                        const Spacer(),
                        _circleButton(
                          icon: Icons.ios_share_rounded,
                          onTap: _shareComingSoon,
                          semantic: 'Share',
                        ),
                        const SizedBox(width: OraSpacing.xs),
                        _circleButton(
                          icon: _saved
                              ? Icons.favorite_rounded
                              : Icons.favorite_border_rounded,
                          iconColor: _saved
                              ? OraColors.primary
                              : OraColors.textPrimary,
                          onTap: _toggleSaved,
                          semantic: 'Favourite',
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              if (_galleryCount > 0)
                Positioned(
                  right: OraSpacing.sm,
                  bottom: OraSpacing.md,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: OraColors.photoScrim,
                      borderRadius: BorderRadius.circular(OraRadius.pill),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.photo_library_outlined,
                          size: 13,
                          color: OraColors.onPhoto,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          '${_galleryPage + 1} / $_galleryCount',
                          style: OraTypography.caption(OraColors.onPhoto),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _shareComingSoon() {
    showOraBottomSheet<void>(
      context: context,
      child: const ListTile(
        leading: Icon(Icons.ios_share_rounded),
        title: Text('Sharing is coming soon'),
        subtitle: Text('Listing share links arrive with the next update.'),
      ),
    );
  }

  Widget _galleryPageItem(BuildContext context, int index) {
    const placeholder = _GalleryEmpty(compact: true);
    // Blurred-cover backdrop + contained foreground keeps every image's
    // aspect ratio intact — portrait, landscape and square all display
    // fully without cropping, zooming or stretching.
    Widget backdrop;
    Widget image;
    if (index < _galleryPhotoCount) {
      final source = index < _photoSources.length
          ? _photoSources[index]
          : null;
      final provider = index < model.galleryImages.length
          ? model.galleryImages[index]
          : null;
      if (source != null) {
        // Cache-backed path — shared LRU disk cache, decode once per photo.
        backdrop = OraListingImage(
          source: source,
          fit: BoxFit.cover,
          filterQuality: FilterQuality.low,
          placeholder: const SizedBox.shrink(),
          fallback: const SizedBox.shrink(),
        );
        image = OraListingImage(
          source: source,
          fit: BoxFit.contain,
          filterQuality: FilterQuality.medium,
          placeholder: placeholder,
          fallback: placeholder,
        );
      } else if (provider != null) {
        backdrop = Image(
          image: provider,
          fit: BoxFit.cover,
          filterQuality: FilterQuality.low,
          errorBuilder: (context, error, stackTrace) =>
              const SizedBox.shrink(),
        );
        image = Image(
          image: provider,
          fit: BoxFit.contain,
          filterQuality: FilterQuality.medium,
          errorBuilder: (context, error, stackTrace) => placeholder,
        );
      } else {
        backdrop = const SizedBox.shrink();
        image = placeholder;
      }
    } else if (index <
        _galleryPhotoCount + model.galleryAssetPaths.length) {
      final path =
          model.galleryAssetPaths[index - _galleryPhotoCount];
      backdrop = Image.asset(
        path,
        fit: BoxFit.cover,
        filterQuality: FilterQuality.low,
        errorBuilder: (context, error, stackTrace) => const SizedBox.shrink(),
      );
      image = Image.asset(
        path,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        errorBuilder: (context, error, stackTrace) => placeholder,
      );
    } else {
      final file = File(
        model.galleryFilePaths[index -
            _galleryPhotoCount -
            model.galleryAssetPaths.length],
      );
      backdrop = Image.file(
        file,
        fit: BoxFit.cover,
        filterQuality: FilterQuality.low,
        errorBuilder: (context, error, stackTrace) => const SizedBox.shrink(),
      );
      image = Image.file(
        file,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        errorBuilder: (context, error, stackTrace) => placeholder,
      );
    }
    return Stack(
      fit: StackFit.expand,
      children: [
        ImageFiltered(
          imageFilter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
          child: ColorFiltered(
            colorFilter: const ColorFilter.mode(
              Color(0x66000000),
              BlendMode.darken,
            ),
            child: backdrop,
          ),
        ),
        image,
      ],
    );
  }

  Widget _circleButton({
    required IconData icon,
    required VoidCallback onTap,
    required String semantic,
    Color iconColor = OraColors.textPrimary,
  }) {
    return Semantics(
      button: true,
      label: semantic,
      child: Material(
        color: OraColors.photoChip,
        shape: const CircleBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Icon(icon, size: 18, color: iconColor),
          ),
        ),
      ),
    );
  }

  // ── Single white sheet: title · rating · host · strip · tabs · address ──

  Widget _sheet() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: OraSpacing.xs),
      padding: const EdgeInsets.fromLTRB(
        OraSpacing.md,
        OraSpacing.md,
        OraSpacing.md,
        OraSpacing.lg,
      ),
      decoration: BoxDecoration(
        color: OraColors.surface,
        borderRadius: BorderRadius.circular(OraRadius.xxl),
        boxShadow: const [
          BoxShadow(
            color: OraColors.shadow,
            blurRadius: 24,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _titleRow(),
          const SizedBox(height: OraSpacing.xxs),
          _locationRow(),
          const SizedBox(height: OraSpacing.xs),
          _ratingRow(),
          const SizedBox(height: OraSpacing.sm),
          _hostCard(),
          const SizedBox(height: OraSpacing.sm),
          _amenityStrip(),
          const SizedBox(height: OraSpacing.xs),
          _tabBar(),
          const SizedBox(height: OraSpacing.sm),
          _tabContent(),
          const SizedBox(height: OraSpacing.sm),
          _addressCard(),
          _factsRow(),
          _priceCard(),
          _reviewsSection(),
        ],
      ),
    );
  }

  Widget _titleRow() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Text(
            model.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: OraTypography.headline(OraColors.textPrimary),
          ),
        ),
        if (model.priceLabel != null) ...[
          const SizedBox(width: OraSpacing.sm),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                model.priceLabel!,
                style: OraTypography.headline(OraColors.primary),
              ),
              if (model.priceUnitLabel != null)
                Text(
                  model.priceUnitLabel!,
                  style: OraTypography.caption(OraColors.textSecondary),
                ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _locationRow() {
    if (model.location == null || model.location!.isEmpty) {
      return const SizedBox.shrink();
    }
    return Row(
      children: [
        const Icon(
          Icons.location_on_outlined,
          size: 16,
          color: OraColors.textSecondary,
        ),
        const SizedBox(width: 4),
        Expanded(
          child: Text(
            model.location!,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: OraTypography.body(OraColors.textSecondary),
          ),
        ),
      ],
    );
  }

  Widget _ratingRow() {
    return Wrap(
      spacing: OraSpacing.xs,
      runSpacing: OraSpacing.xxs,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.star_rounded,
              size: 20,
              color: OraColors.primary,
            ),
            const SizedBox(width: 4),
            Text(
              _hasRating
                  ? '${model.rating!.toStringAsFixed(1)} '
                      '(${model.reviewCount} reviews)'
                  : 'New listing',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: OraTypography.bodyEmphasis(OraColors.textPrimary),
            ),
          ],
        ),
        if (model.hostVerified == true) const _VerifiedBadge(),
      ],
    );
  }

  Widget _hostCard() {
    if (model.hostName == null) return const SizedBox.shrink();
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.card),
      ),
      child: Row(
        children: [
          Stack(
            children: [
              CircleAvatar(
                radius: 24,
                backgroundColor: OraColors.surface,
                child: Text(
                  model.hostName!.isEmpty
                      ? '?'
                      : model.hostName![0].toUpperCase(),
                  style: OraTypography.title(OraColors.primary),
                ),
              ),
              if (model.hostVerified == true)
                const Positioned(
                  right: 0,
                  bottom: 0,
                  child: _AvatarBadge(),
                ),
            ],
          ),
          const SizedBox(width: OraSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Hosted by ${model.hostName}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                if (model.hostVerified != null)
                  Text(
                    model.hostVerified! ? 'Verified host' : 'Not verified',
                    style: OraTypography.caption(OraColors.textSecondary),
                  ),
                // OLX-style: the verified contact number is visible right on
                // the host card before the customer decides to call.
                if (_contactPhone.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.phone_rounded,
                          size: 13,
                          color: OraColors.primary,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          _contactPhone,
                          style: OraTypography.caption(OraColors.primary)
                              .copyWith(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Amenity icon strip (reference summary row) ──────────────────────────

  Widget _amenityStrip() {
    if (model.amenities.isEmpty) {
      return Text(
        'Amenities will be listed by verified hosts.',
        style: OraTypography.body(OraColors.textSecondary),
      );
    }
    return SizedBox(
      height: 86,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: model.amenities.length,
        separatorBuilder: (_, __) => const SizedBox(width: OraSpacing.xs),
        itemBuilder: (context, index) => SizedBox(
          width: 76,
          child: _AmenityTile(name: model.amenities[index]),
        ),
      ),
    );
  }

  // ── Tabs: About | Amenities | House Rules ───────────────────────────────

  Widget _tabBar() {
    // House Rules only appears when the listing actually carries rules —
    // the posting form doesn't collect them yet, so the tab was dead UI
    // showing a placeholder that read like a missing feature.
    final labels = {
      _DetailTab.about: 'About',
      _DetailTab.amenities: 'Amenities',
      if (model.rules.isNotEmpty) _DetailTab.rules: 'House Rules',
    };
    return DecoratedBox(
      decoration: const BoxDecoration(
        border: Border(
          bottom: BorderSide(color: OraColors.divider),
        ),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (final entry in labels.entries)
              Padding(
                padding: const EdgeInsets.only(right: OraSpacing.lg),
                child: GestureDetector(
                  onTap: () => setState(() => _tab = entry.key),
                  behavior: HitTestBehavior.opaque,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        entry.value,
                        style: _tab == entry.key
                            ? OraTypography.bodyEmphasis(OraColors.primary)
                            : OraTypography.body(OraColors.textSecondary),
                      ),
                      const SizedBox(height: 6),
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 150),
                        height: 2.5,
                        width: _tab == entry.key ? 28 : 0,
                        decoration: BoxDecoration(
                          color: OraColors.primary,
                          borderRadius:
                              BorderRadius.circular(OraRadius.pill),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _tabContent() {
    if (_tab == _DetailTab.rules && model.rules.isEmpty) {
      _tab = _DetailTab.about;
    }
    switch (_tab) {
      case _DetailTab.about:
        return _aboutContent();
      case _DetailTab.amenities:
        return _amenitiesContent();
      case _DetailTab.rules:
        return _rulesContent();
    }
  }

  Widget _aboutContent() {
    final description = model.description ??
        'Description will appear once a verified host lists a property.';
    final collapsible = description.length > 160;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          description,
          maxLines: _aboutExpanded ? null : 3,
          overflow: _aboutExpanded ? null : TextOverflow.ellipsis,
          style: OraTypography.body(OraColors.textSecondary),
        ),
        if (collapsible)
          GestureDetector(
            onTap: () => setState(() => _aboutExpanded = !_aboutExpanded),
            child: Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xxs),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text(
                    _aboutExpanded ? 'Show less' : 'Read More',
                    style: OraTypography.bodyEmphasis(OraColors.primary),
                  ),
                  Icon(
                    _aboutExpanded
                        ? Icons.keyboard_arrow_up_rounded
                        : Icons.keyboard_arrow_down_rounded,
                    size: 18,
                    color: OraColors.primary,
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _amenitiesContent() {
    if (model.amenities.isEmpty) {
      return _placeholderText(
        'Amenities will be listed by verified hosts.',
      );
    }
    return Wrap(
      spacing: OraSpacing.xs,
      runSpacing: OraSpacing.xs,
      children: [
        for (final amenity in model.amenities)
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: OraSpacing.sm,
              vertical: OraSpacing.xs,
            ),
            decoration: BoxDecoration(
              color: OraColors.surfaceElevated,
              borderRadius: BorderRadius.circular(OraRadius.pill),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  _AmenityTile.iconFor(amenity),
                  size: 15,
                  color: OraColors.primary,
                ),
                const SizedBox(width: 6),
                Text(
                  amenity,
                  style: OraTypography.body(OraColors.textPrimary),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _rulesContent() {
    if (model.rules.isEmpty) {
      return _placeholderText(
        'House rules will be shown with a verified listing.',
      );
    }
    return Column(
      children: [
        for (final rule in model.rules)
          Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.xs),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: const BoxDecoration(
                    color: OraColors.surfaceElevated,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.check_rounded,
                    size: 12,
                    color: OraColors.primary,
                  ),
                ),
                const SizedBox(width: OraSpacing.xs),
                Expanded(
                  child: Text(
                    rule,
                    style: OraTypography.body(OraColors.textSecondary),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  // ── Address card ────────────────────────────────────────────────────────

  Widget _addressCard() {
    final address = model.address;
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.card),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: OraColors.surface,
              borderRadius: BorderRadius.circular(OraRadius.md),
            ),
            child: const Icon(
              Icons.location_on_rounded,
              color: OraColors.primary,
              size: 24,
            ),
          ),
          const SizedBox(width: OraSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Address',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                Text(
                  address ??
                      'Address will be shared once a verified listing is '
                          'available.',
                  style: OraTypography.body(OraColors.textSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Facts row (type · bedrooms · guests · category) ─────────────────────

  Widget _factsRow() {
    final facts = <(IconData, String)>[
      if (model.propertyTypeLabel != null &&
          model.propertyTypeLabel!.isNotEmpty)
        (Icons.home_work_outlined, model.propertyTypeLabel!),
      if (model.bedrooms != null)
        (Icons.bed_outlined, '${model.bedrooms} Bedrooms'),
      if (model.maxGuests != null)
        (Icons.group_outlined, '${model.maxGuests} Guests'),
      if (model.categoryLabel != null && model.categoryLabel!.isNotEmpty)
        (Icons.category_outlined, model.categoryLabel!),
    ];
    if (facts.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: OraSpacing.sm),
      child: Wrap(
        spacing: OraSpacing.xs,
        runSpacing: OraSpacing.xs,
        children: [
          for (final fact in facts)
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: OraSpacing.sm,
                vertical: OraSpacing.xs,
              ),
              decoration: BoxDecoration(
                color: OraColors.surfaceElevated,
                borderRadius: BorderRadius.circular(OraRadius.pill),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(fact.$1, size: 15, color: OraColors.primary),
                  const SizedBox(width: 6),
                  Text(
                    fact.$2,
                    style: OraTypography.caption(OraColors.textPrimary),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  // ── Price breakdown / availability / reviews (below the fold, real data) ──

  /// Honest availability line: when the vendor has flipped the listing
  /// unavailable, customers see that plainly instead of the generic text.
  Widget _availabilityLine() {
    final available = _fetchedAvailable ?? model.available;
    if (!available) {
      return Row(
        children: [
          const Icon(
            Icons.pause_circle_outline_rounded,
            size: 16,
            color: OraColors.danger,
          ),
          const SizedBox(width: OraSpacing.xs),
          Expanded(
            child: Text(
              'Currently unavailable — check back later',
              style: OraTypography.body(
                OraColors.danger,
              ).copyWith(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      );
    }
    return _placeholderText(model.availability!);
  }

  Widget _priceCard() {
    if (model.priceBreakdown == null && model.availability == null) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(top: OraSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Price breakdown',
            style: OraTypography.sectionTitle(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          if (model.priceBreakdown != null)
            for (final line in model.priceBreakdown!.lines)
              Padding(
                padding: const EdgeInsets.symmetric(
                  vertical: OraSpacing.xxs,
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        line.label,
                        style: OraTypography.body(OraColors.textSecondary),
                      ),
                    ),
                    Text(
                      line.amount,
                      style: OraTypography.body(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
          if (model.priceBreakdown != null) ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: OraSpacing.xs),
              child: Divider(height: 1),
            ),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Total',
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                ),
                Text(
                  model.priceBreakdown!.total,
                  style: OraTypography.bodyEmphasis(OraColors.primary),
                ),
              ],
            ),
          ],
          if (model.availability != null) ...[
            const SizedBox(height: OraSpacing.sm),
            Text(
              'Availability',
              style: OraTypography.sectionTitle(OraColors.textPrimary),
            ),
            const SizedBox(height: OraSpacing.xxs),
            _availabilityLine(),
          ],
        ],
      ),
    );
  }

  Widget _reviewsSection() {
    if (model.reviews.isEmpty && !_hasRating) {
      return Padding(
        padding: const EdgeInsets.only(top: OraSpacing.sm),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Reviews',
              style: OraTypography.sectionTitle(OraColors.textPrimary),
            ),
            const SizedBox(height: OraSpacing.xxs),
            _placeholderText(
              'Reviews will appear once verified stays are listed.',
            ),
          ],
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(top: OraSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Reviews',
            style: OraTypography.sectionTitle(OraColors.textPrimary),
          ),
          for (final review in model.reviews)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.sm),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CircleAvatar(
                    radius: 16,
                    backgroundColor: OraColors.surfaceElevated,
                    child: Text(
                      review.author.isEmpty
                          ? '?'
                          : review.author[0].toUpperCase(),
                      style: OraTypography.caption(OraColors.primary),
                    ),
                  ),
                  const SizedBox(width: OraSpacing.xs),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          review.author,
                          style: OraTypography.bodyEmphasis(
                            OraColors.textPrimary,
                          ),
                        ),
                        Text(
                          review.comment,
                          style: OraTypography.body(OraColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  if (review.rating != null)
                    Text(
                      review.rating!.toStringAsFixed(1),
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  /// Chat entry point parallel to the call CTA. The chat module itself is
  /// being supplied separately — until it is integrated this is an honest
  /// placeholder that tells the user it is coming, never a dead button.
  Widget _chatButton() {
    return OraButton(
      label: 'Chat',
      leadingIcon: Icons.chat_bubble_outline_rounded,
      foregroundColor: OraColors.textPrimary,
      onPressed: () {
        final listingId = widget.listingId;
        if (listingId == null) {
          // Widget-test / preview fixture without a backing listing.
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              const SnackBar(
                content: Text('Chat needs a live listing.'),
                duration: Duration(seconds: 2),
              ),
            );
          return;
        }
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => RentalChatView(
              listingId: listingId,
              title: model.title,
              otherPartyName: model.hostName,
            ),
          ),
        );
      },
    );
  }

  Widget _placeholderText(String text) =>
      Text(text, style: OraTypography.body(OraColors.textSecondary));
}

// ─── Small pieces ──────────────────────────────────────────────────────────

class _GalleryEmpty extends StatelessWidget {
  const _GalleryEmpty({this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF9EDE6), Color(0xFFFBEAD8)],
        ),
      ),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: EdgeInsets.all(compact ? 14 : 20),
              decoration: BoxDecoration(
                color: OraColors.surface.withValues(alpha: 0.75),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.home_work_outlined,
                size: compact ? 34 : 48,
                color: OraColors.primary,
              ),
            ),
            if (!compact) ...[
              const SizedBox(height: OraSpacing.sm),
              Text(
                'Photos coming soon',
                style: OraTypography.bodyEmphasis(OraColors.textPrimary),
              ),
              Text(
                'This verified listing has no photos yet',
                style: OraTypography.caption(OraColors.textSecondary),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _AvatarBadge extends StatelessWidget {
  const _AvatarBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(2),
      decoration: const BoxDecoration(
        color: OraColors.surface,
        shape: BoxShape.circle,
      ),
      child: const Icon(
        Icons.verified_rounded,
        size: 14,
        color: OraColors.primary,
      ),
    );
  }
}

class _VerifiedBadge extends StatelessWidget {
  const _VerifiedBadge();

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(
          Icons.verified_user_outlined,
          size: 16,
          color: OraColors.primary,
        ),
        const SizedBox(width: 4),
        Text(
          'Verified Property',
          style: OraTypography.body(OraColors.primary),
        ),
      ],
    );
  }
}

class _AmenityTile extends StatelessWidget {
  const _AmenityTile({required this.name});

  final String name;

  static const _icons = <String, IconData>{
    'wi-fi': Icons.wifi_rounded,
    'wifi': Icons.wifi_rounded,
    'ac': Icons.ac_unit_rounded,
    'air conditioning': Icons.ac_unit_rounded,
    'parking': Icons.local_parking_rounded,
    'furnished': Icons.chair_outlined,
    'kitchen': Icons.soup_kitchen_outlined,
    'tv': Icons.tv_rounded,
    'smart tv': Icons.tv_rounded,
    'security': Icons.verified_user_outlined,
    'laundry': Icons.local_laundry_service_outlined,
    'pool': Icons.pool_rounded,
    'swimming pool': Icons.pool_rounded,
    'gym': Icons.fitness_center_rounded,
    'elevator': Icons.elevator_outlined,
    'balcony': Icons.balcony_outlined,
    'gas': Icons.local_fire_department_outlined,
    'water': Icons.water_drop_outlined,
    'electricity': Icons.bolt_outlined,
    'backup power': Icons.power_outlined,
    'cctv': Icons.videocam_outlined,
    'caretaker': Icons.support_agent_rounded,
  };

  static IconData iconFor(String name) =>
      _icons[name.toLowerCase()] ?? Icons.check_circle_outline;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            color: OraColors.surfaceElevated,
            borderRadius: BorderRadius.circular(OraRadius.md),
          ),
          child: Icon(iconFor(name), size: 22, color: OraColors.primary),
        ),
        const SizedBox(height: 6),
        Text(
          name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: OraTypography.caption(OraColors.textSecondary),
        ),
      ],
    );
  }
}
