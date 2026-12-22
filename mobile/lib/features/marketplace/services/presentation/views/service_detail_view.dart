import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import 'dart:async';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../data/services_models.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/services_providers.dart';
import '../../../data/listing_image_cache.dart';
import '../../../shared/widgets/ora_listing_image.dart';
import '../../../../saved_listings/presentation/view_models/saved_listings_view_model.dart';
import 'service_inquiry_thread_view.dart';

/// Customer-facing service listing detail — full gallery, category
/// details, provider card, reviews and the contact/chat entry points.
/// Contact details only appear when the backend discloses them (active
/// inquiry) — browse surfaces never carry them.
class ServiceDetailView extends ConsumerWidget {
  const ServiceDetailView({required this.listingId, super.key});

  final String listingId;

  static String path(String listingId) =>
      '/services/listing/${Uri.encodeComponent(listingId)}';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(serviceListingDetailProvider(listingId));
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      body: detail.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(OraSpacing.lg),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  ref
                      .read(failureMapperProvider)
                      .fromException(error)
                      .userMessage,
                  textAlign: TextAlign.center,
                  style: OraTypography.body(OraColors.textSecondary),
                ),
                const SizedBox(height: OraSpacing.md),
                OraButton(
                  label: 'Retry',
                  onPressed: () =>
                      ref.invalidate(serviceListingDetailProvider(listingId)),
                ),
              ],
            ),
          ),
        ),
        data: (listing) => _ServiceDetailBody(listing: listing),
      ),
    );
  }
}

class _ServiceDetailBody extends ConsumerStatefulWidget {
  const _ServiceDetailBody({required this.listing});

  final ServiceListing listing;

  @override
  ConsumerState<_ServiceDetailBody> createState() =>
      _ServiceDetailBodyState();
}

class _ServiceDetailBodyState extends ConsumerState<_ServiceDetailBody> {
  final _galleryController = PageController();
  int _galleryPage = 0;

  /// Same persisted-heart contract as the rental detail — the Saved screen
  /// (sidebar) reads this same store.
  bool get _saved => SavedListingsNotifier.isSaved(
        ref.watch(savedListingsProvider).valueOrNull,
        'service:${widget.listing.listingId}',
      );

  void _toggleSaved() {
    unawaited(
      ref
          .read(savedListingsProvider.notifier)
          .toggleService(widget.listing)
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

  @override
  void dispose() {
    _galleryController.dispose();
    super.dispose();
  }

  void _startChat() {
    // Same contract as the rental detail: Chat opens the full chat module
    // directly — the view reuses an existing thread or creates it on the
    // first message. No pre-compose sheet.
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ServiceInquiryThreadView(
          listingId: widget.listing.listingId,
          listingTitle: widget.listing.title,
          otherPartyName: widget.listing.vendorDisplayName,
        ),
      ),
    );
  }

  Future<void> _call(String number) async {
    final uri = Uri(scheme: 'tel', path: number);
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  @override
  Widget build(BuildContext context) {
    final listing = widget.listing;
    final reviews = ref.watch(serviceListingReviewsProvider(listing.listingId));

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: EdgeInsets.zero,
            children: [
        // Gallery is always rendered — an empty placeholder keeps the
        // overlapping white card anchored correctly when a listing has
        // no photos (same contract as the rental detail).
        Padding(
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
                    if (listing.images.isEmpty)
                      const _ServiceGalleryEmpty()
                    else
                      PageView.builder(
                      controller: _galleryController,
                      itemCount: listing.images.length,
                      onPageChanged: (i) {
                        setState(() => _galleryPage = i);
                        // Bounded prefetch — warm only the next photo so
                        // the following swipe is instant, same as rental.
                        final next = i + 1;
                        if (next < listing.images.length) {
                          unawaited(
                            ListingImageCache.instance.bytesFor(
                              listing.images[next],
                            ),
                          );
                        }
                      },
                      itemBuilder: (context, index) => _ServiceGalleryPage(
                        source: listing.images[index],
                      ),
                    ),
                    // Readability scrim + floating buttons — same
                    // full-bleed header as the rental detail (no AppBar).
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
                            colors: [
                              OraColors.photoScrim,
                              Colors.transparent,
                            ],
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
                                onTap: () =>
                                    Navigator.of(context).maybePop(),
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
                    if (listing.images.length > 1)
                      Positioned(
                        right: OraSpacing.sm,
                        bottom: OraSpacing.sm,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: OraSpacing.xs,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: OraColors.photoScrim,
                            borderRadius: BorderRadius.circular(
                              OraRadius.pill,
                            ),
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
                                '${_galleryPage + 1} / ${listing.images.length}',
                                style: OraTypography.caption(
                                  OraColors.onPhoto,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        // Rental-parity sheet: rounded white card slides up over the
        // gallery bottom edge, carrying every section in the same visual
        // order as the property detail page.
        Transform.translate(
          offset: const Offset(0, -OraSpacing.lg),
          child: Container(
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
                // Title + right-aligned price — same header as rental.
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        listing.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: OraTypography.headline(OraColors.textPrimary),
                      ),
                    ),
                    const SizedBox(width: OraSpacing.sm),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          'PKR ${listing.priceRupees}',
                          style: OraTypography.headline(OraColors.primary),
                        ),
                        Text(
                          '/ ${listing.priceUnit}',
                          style: OraTypography.caption(
                            OraColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: OraSpacing.xxs),
                Row(
                  children: [
                    const Icon(
                      Icons.location_on_outlined,
                      size: 16,
                      color: OraColors.textSecondary,
                    ),
                    const SizedBox(width: 2),
                    Expanded(
                      child: Text(
                        [
                          listing.city,
                          if (listing.area != null) listing.area!,
                        ].join(', '),
                        style: OraTypography.body(OraColors.textSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: OraSpacing.xs),
                Row(
                  children: [
                    if (listing.ratingCount > 0)
                      Text(
                        '★ ${listing.ratingAvg.toStringAsFixed(1)} '
                        '(${listing.ratingCount})',
                        style: OraTypography.body(OraColors.gold),
                      )
                    else
                      Text(
                        '★ New listing',
                        style: OraTypography.body(OraColors.gold),
                      ),
                    const SizedBox(width: OraSpacing.sm),
                    const Icon(
                      Icons.verified_rounded,
                      size: 15,
                      color: OraColors.primary,
                    ),
                    const SizedBox(width: 3),
                    Text(
                      'Verified provider',
                      style: OraTypography.caption(OraColors.primary)
                          .copyWith(fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
                const SizedBox(height: OraSpacing.sm),
                _ProviderCard(listing: listing),
                if (listing.features.isNotEmpty) ...[
                  const SizedBox(height: OraSpacing.sm),
                  _FeatureStrip(features: listing.features),
                ],
                const SizedBox(height: OraSpacing.xs),
                _ServiceDetailTabs(listing: listing),
                const SizedBox(height: OraSpacing.sm),
                _LocationCard(listing: listing),
                _CategoryPills(listing: listing),
                if (listing.timing != null) ...[
                  const SizedBox(height: OraSpacing.xs),
                  Text(
                    'Availability: ${listing.timing}',
                    style: OraTypography.body(OraColors.textSecondary),
                  ),
                ],
                const SizedBox(height: OraSpacing.sm),
              const SizedBox(height: OraSpacing.lg),
              Text(
                'Reviews',
                style: OraTypography.sectionTitle(OraColors.textPrimary),
              ),
              const SizedBox(height: OraSpacing.xs),
              reviews.when(
                loading: () => const Padding(
                  padding: EdgeInsets.all(OraSpacing.md),
                  child: Center(child: CircularProgressIndicator()),
                ),
                error: (_, __) => Text(
                  'Reviews unavailable.',
                  style: OraTypography.body(OraColors.textSecondary),
                ),
                data: (items) => items.isEmpty
                    ? Text(
                        'No reviews yet.',
                        style: OraTypography.body(OraColors.textSecondary),
                      )
                    : Column(
                        children: [
                          for (final review in items.take(10))
                            _ReviewTile(review: review),
                        ],
                      ),
              ),
            ],
            ),
          ),
        ),
            ],
          ),
        ),
        // Pinned action bar — same half-width Chat / Call row the rental
        // detail pins to the bottom edge.
        SafeArea(
          minimum: const EdgeInsets.fromLTRB(
            OraSpacing.md,
            0,
            OraSpacing.md,
            OraSpacing.md,
          ),
          child: Row(
            children: [
              Expanded(
                child: OraButton(
                  label: 'Chat',
                  leadingIcon: Icons.chat_bubble_outline_rounded,
                  foregroundColor: OraColors.textPrimary,
                  onPressed: _startChat,
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                // Privacy model: the provider's number is disclosed only
                // after the customer opens a chat — the call affordance
                // stays visibly disabled until then, never just absent.
                child: OraButton(
                  label: 'Call',
                  leadingIcon: listing.contactNumber != null
                      ? Icons.phone_rounded
                      : Icons.lock_outline_rounded,
                  foregroundColor: OraColors.textPrimary,
                  onPressed: listing.contactNumber != null
                      ? () => _call(listing.contactNumber!)
                      : null,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  void _shareComingSoon() {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Sharing is coming soon.')));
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
}

/// Provider identity card — rental "Hosted by" card translated to services.
/// Avatar + verified badge, provider name, and the verified contact number
/// shown OLX-style before the customer commits to a call.
class _ProviderCard extends ConsumerWidget {
  const _ProviderCard({required this.listing});

  final ServiceListing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final name = listing.vendorDisplayName ?? 'Service provider';
    final phone = listing.contactNumber ?? '';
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
                  name.isEmpty ? '?' : name[0].toUpperCase(),
                  style: OraTypography.title(OraColors.primary),
                ),
              ),
              const Positioned(
                right: 0,
                bottom: 0,
                child: CircleAvatar(
                  radius: 8,
                  backgroundColor: OraColors.primary,
                  child: Icon(
                    Icons.check_rounded,
                    size: 10,
                    color: OraColors.primaryForeground,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(width: OraSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Provided by $name',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                Text(
                  'Verified provider',
                  style: OraTypography.caption(OraColors.textSecondary),
                ),
                if (phone.isNotEmpty)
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
                          phone,
                          style: OraTypography.caption(OraColors.primary)
                              .copyWith(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                  )
                else
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      "The provider's number is shared after you start a "
                      'conversation.',
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Feature tiles — the amenity-icon-strip treatment from the rental page,
/// translated to service features with a sensible icon per known feature.
class _FeatureStrip extends StatelessWidget {
  const _FeatureStrip({required this.features});

  final List<String> features;

  static const _icons = {
    'On-site Service': Icons.home_repair_service_rounded,
    'Express Service': Icons.bolt_rounded,
    'Warranty': Icons.verified_user_rounded,
    'Parts Included': Icons.build_circle_rounded,
    'Emergency': Icons.emergency_rounded,
    'Same Day': Icons.today_rounded,
    'Trained Staff': Icons.groups_rounded,
    '24/7 Support': Icons.support_agent_rounded,
  };

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 76,
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: [
          for (final feature in features)
            Padding(
              padding: const EdgeInsets.only(right: OraSpacing.xs),
              child: SizedBox(
                width: 74,
                child: Column(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: OraColors.primaryMuted,
                        borderRadius:
                            BorderRadius.circular(OraRadius.card),
                      ),
                      child: Icon(
                        _icons[feature] ?? Icons.check_circle_outline_rounded,
                        size: 20,
                        color: OraColors.primary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      feature,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// About / What's Included tabs — same underline-tab treatment as rental.
class _ServiceDetailTabs extends StatefulWidget {
  const _ServiceDetailTabs({required this.listing});

  final ServiceListing listing;

  @override
  State<_ServiceDetailTabs> createState() => _ServiceDetailTabsState();
}

class _ServiceDetailTabsState extends State<_ServiceDetailTabs> {
  var _tab = 0;

  @override
  Widget build(BuildContext context) {
    final listing = widget.listing;
    final labels = [
      'About',
      if (listing.features.isNotEmpty) "What's included",
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DecoratedBox(
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: OraColors.divider)),
          ),
          child: Row(
            children: [
              for (var i = 0; i < labels.length; i++)
                Padding(
                  padding: const EdgeInsets.only(right: OraSpacing.lg),
                  child: GestureDetector(
                    onTap: () => setState(() => _tab = i),
                    behavior: HitTestBehavior.opaque,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          labels[i],
                          style: _tab == i
                              ? OraTypography.bodyEmphasis(OraColors.primary)
                              : OraTypography.body(OraColors.textSecondary),
                        ),
                        const SizedBox(height: 6),
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 150),
                          height: 2.5,
                          width: _tab == i ? 28 : 0,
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
        const SizedBox(height: OraSpacing.sm),
        if (_tab == 0)
          Text(
            listing.description,
            style: OraTypography.body(OraColors.textPrimary),
          )
        else
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final feature in listing.features)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.sm,
                    vertical: OraSpacing.xxs,
                  ),
                  decoration: BoxDecoration(
                    color: OraColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(OraRadius.pill),
                  ),
                  child: Text(
                    feature,
                    style: OraTypography.caption(OraColors.textPrimary),
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

/// Location card — rental's tinted address card translated to service
/// city/area (services serve an area, not a fixed address).
class _LocationCard extends StatelessWidget {
  const _LocationCard({required this.listing});

  final ServiceListing listing;

  @override
  Widget build(BuildContext context) {
    final text = [
      if ((listing.address ?? '').isNotEmpty) listing.address!,
      listing.city,
      if (listing.area != null) listing.area!,
    ].join(', ');
    return Container(
      margin: const EdgeInsets.symmetric(vertical: OraSpacing.xs),
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.card),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: OraColors.primaryMuted,
              borderRadius: BorderRadius.circular(OraRadius.input),
            ),
            child: const Icon(
              Icons.location_on_rounded,
              size: 18,
              color: OraColors.primary,
            ),
          ),
          const SizedBox(width: OraSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Service area',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                Text(
                  text,
                  style: OraTypography.caption(OraColors.textSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Category pills — readable catalogue names, same pill style as rental.
class _CategoryPills extends ConsumerWidget {
  const _CategoryPills({required this.listing});

  final ServiceListing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final catalogue = ref.watch(catalogueProvider).valueOrNull;
    final cat = catalogue?.serviceCategory(listing.categoryId);
    ServiceSubcategory? sub;
    if (cat != null) {
      for (final s in cat.subcategories) {
        if (s.id == listing.subcategoryId) sub = s;
      }
    }
    return Wrap(
      spacing: OraSpacing.xs,
      children: [
        if (sub != null) _pill(sub.name, Icons.build_outlined),
        if (cat != null) _pill(cat.name, Icons.category_outlined),
      ],
    );
  }

  Widget _pill(String label, IconData icon) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: OraSpacing.sm,
        vertical: OraSpacing.xxs,
      ),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: OraColors.primary),
          const SizedBox(width: 4),
          // Long subcategory names must shrink inside the pill — an
          // unconstrained Row child overflows the card edge.
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: OraTypography.caption(OraColors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile({required this.review});

  final ServiceReview review;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: OraSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                '★' * review.rating + '☆' * (5 - review.rating),
                style: OraTypography.body(OraColors.gold),
              ),
              const SizedBox(width: OraSpacing.xs),
              Text(
                'Verified completion',
                style: OraTypography.caption(OraColors.success),
              ),
            ],
          ),
          if (review.text != null && review.text!.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                review.text!,
                style: OraTypography.body(OraColors.textPrimary),
              ),
            ),
        ],
      ),
    );
  }
}

/// Empty-gallery placeholder — same treatment as the rental detail's
/// _GalleryEmpty so the photo card always occupies its slot.
class _ServiceGalleryEmpty extends StatelessWidget {
  const _ServiceGalleryEmpty();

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
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: OraColors.surface.withValues(alpha: 0.75),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.home_repair_service_outlined,
                size: 48,
                color: OraColors.primary,
              ),
            ),
            const SizedBox(height: OraSpacing.sm),
            Text(
              'Photos coming soon',
              style: OraTypography.bodyEmphasis(OraColors.textPrimary),
            ),
            Text(
              'This verified provider has no photos yet',
              style: OraTypography.caption(OraColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

/// One gallery page — identical rendering logic to the rental detail:
/// blurred cover backdrop fills the frame while the contained foreground
/// keeps every photo's true aspect ratio (no cropping or stretching).
class _ServiceGalleryPage extends StatelessWidget {
  const _ServiceGalleryPage({required this.source});

  final String source;

  @override
  Widget build(BuildContext context) {
    const placeholder = ColoredBox(color: OraColors.surfaceElevated);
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
            child: OraListingImage(
              source: source,
              fit: BoxFit.cover,
              filterQuality: FilterQuality.low,
              placeholder: const SizedBox.shrink(),
              fallback: const SizedBox.shrink(),
            ),
          ),
        ),
        OraListingImage(
          source: source,
          fit: BoxFit.contain,
          filterQuality: FilterQuality.medium,
          placeholder: placeholder,
          fallback: placeholder,
        ),
      ],
    );
  }
}
