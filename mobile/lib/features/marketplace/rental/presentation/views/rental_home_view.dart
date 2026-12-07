import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_section_header.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';
import '../../domain/rental_catalogue_search.dart';
import '../../../shared/demo/demo_listings.dart';
import '../../../shared/widgets/illustrated_category_card.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../shared/widgets/marketplace_search_field.dart';
import '../../../shared/widgets/rental_listing_card.dart';
import 'rental_filter_sheet.dart';
import 'rental_property_detail_view.dart';

class RentalHomeView extends ConsumerStatefulWidget {
  const RentalHomeView({super.key});

  @override
  ConsumerState<RentalHomeView> createState() => _RentalHomeViewState();
}

class _RentalHomeViewState extends ConsumerState<RentalHomeView> {
  String? _selectedCategoryId;
  String _query = '';
  RentalFilterState _filters = RentalFilterState();

  /// Filter-sheet sort → browse API `sort` param.
  static String? _sortParam(RentalSortOrder order) => switch (order) {
    RentalSortOrder.relevance => 'newest',
    RentalSortOrder.price => 'price_asc',
    RentalSortOrder.rating => 'rating_desc',
  };

  /// Filter-sheet fields the browse API doesn't carry are applied locally:
  /// price range, amenity subset, minimum rating and guest capacity.
  bool _matchesLocalFilters(MarketplaceListing listing) {
    final minPrice = int.tryParse(_filters.minimumPrice);
    final maxPrice = int.tryParse(_filters.maximumPrice);
    if (minPrice != null && listing.price < minPrice) return false;
    if (maxPrice != null && listing.price > maxPrice) return false;
    if (_filters.amenities.isNotEmpty) {
      final have = {
        for (final a in listing.amenities) a.trim().toLowerCase(),
      };
      for (final want in _filters.amenities) {
        if (!have.contains(want.trim().toLowerCase())) return false;
      }
    }
    final minRating = _filters.minimumRating;
    if (minRating != null) {
      final rating = (listing.details['ratingAvg'] as num?)?.toDouble() ?? 0;
      if (rating < minRating) return false;
    }
    if (_filters.guests > 1) {
      final maxGuests = (listing.details['maxGuests'] as num?)?.toInt();
      if (maxGuests != null && maxGuests < _filters.guests) return false;
    }
    return true;
  }

  Future<void> _openFilters(List<RentalCategory> categories) async {
    final result = await showModalBottomSheet<RentalFilterState>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => RentalFilterSheet(
        initialValue: _filters,
        propertyTypes: categories.map((category) => category.name).toList(),
      ),
    );
    if (result != null && mounted) {
      String? selectedId;
      for (final category in categories) {
        if (category.name == result.propertyType) {
          selectedId = category.id;
          break;
        }
      }
      setState(() {
        _filters = result;
        _selectedCategoryId = selectedId;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final padding = Responsive.horizontalPadding(context);
    final catalogue = ref.watch(catalogueProvider);
    final demoEnabled = ref.watch(demoListingsEnabledProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Rental')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.rental,
      ),
      body: catalogue.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stackTrace) => const MarketplaceEmptyState(
          title: 'Catalogue unavailable',
          message: 'Please try again later.',
        ),
        data: (data) {
          final categories = data.rental;
          final selectedCategories = _selectedCategoryId == null
              ? categories
              : categories
                    .where((category) => category.id == _selectedCategoryId)
                    .toList(growable: false);
          final nearCategory = selectedCategories.isEmpty
              ? null
              : selectedCategories.first;
          // Vendor-posted properties surface first, ahead of demo samples.
          final selectedCategoryIds = {
            for (final c in selectedCategories) c.id,
          };
          final published = ref.watch(
            publishedListingsProvider(
              PublishedQuery(
                type: 'rental',
                categoryId: _selectedCategoryId,
                city: _filters.cityArea.isEmpty ? null : _filters.cityArea,
                sort: _sortParam(_filters.sortOrder),
              ),
            ),
          );
          final vendorListings = [
            for (final listing
                in published.valueOrNull?.items ??
                    const <MarketplaceListing>[])
              if (selectedCategoryIds.contains(listing.categoryId) &&
                  _matchesLocalFilters(listing))
                listing,
          ].take(6).toList();
          final nearYouListings = demoEnabled && nearCategory != null
              ? demoRentalListings(nearCategory).take(3).toList()
              : const <DemoRentalListing>[];
          final nearYouCount = vendorListings.length + nearYouListings.length;
          final searchResults = _query.trim().isEmpty
              ? const <RentalSearchMatch>[]
              : RentalCatalogueSearch.search(categories, _query);
          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 900),
              child: CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.md,
                      padding,
                      OraSpacing.md,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const _RentalHero(),
                          const SizedBox(height: OraSpacing.md),
                          Row(
                            children: [
                              Expanded(
                                child: MarketplaceSearchField(
                                  hintText: 'Search homes, stays or spaces',
                                  onChanged: (value) =>
                                      setState(() => _query = value),
                                ),
                              ),
                              const SizedBox(width: OraSpacing.xs),
                              IconButton.filledTonal(
                                tooltip: 'Open filters',
                                onPressed: () => _openFilters(categories),
                                icon: const Icon(Icons.tune_rounded),
                              ),
                            ],
                          ),
                          if (_query.trim().isNotEmpty) ...[
                            const SizedBox(height: OraSpacing.xs),
                            Text(
                              'Results match property types — open one to '
                              'browse live listings inside it.',
                              style: OraTypography.caption(OraColors.textMuted),
                            ),
                          ],
                          const SizedBox(height: OraSpacing.lg),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Categories',
                                  style: OraTypography.title(
                                    OraColors.textPrimary,
                                  ),
                                ),
                              ),
                              if (_selectedCategoryId != null)
                                TextButton(
                                  onPressed: () => setState(
                                    () => _selectedCategoryId = null,
                                  ),
                                  child: const Text('Show all'),
                                ),
                            ],
                          ),
                          const SizedBox(height: OraSpacing.xs),
                          SizedBox(
                            height: 48,
                            child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              itemCount: categories.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(width: OraSpacing.xs),
                              itemBuilder: (context, index) {
                                final category = categories[index];
                                return ChoiceChip(
                                  label: Text(
                                    category.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  selected: _selectedCategoryId == category.id,
                                  onSelected: (selected) => setState(
                                    () => _selectedCategoryId = selected
                                        ? category.id
                                        : null,
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (_query.trim().isNotEmpty) ...[
                    if (searchResults.isEmpty)
                      const SliverPadding(
                        padding: EdgeInsets.symmetric(
                          horizontal: OraSpacing.md,
                        ),
                        sliver: SliverToBoxAdapter(
                          child: MarketplaceEmptyState(
                            title: 'No matching property types',
                            message:
                                'Try a different name or a related keyword.',
                          ),
                        ),
                      )
                    else
                      SliverPadding(
                        padding: EdgeInsets.symmetric(horizontal: padding),
                        sliver: SliverList(
                          delegate: SliverChildBuilderDelegate((
                            context,
                            index,
                          ) {
                            final match = searchResults[index];
                            return Padding(
                              padding: const EdgeInsets.only(
                                bottom: OraSpacing.xs,
                              ),
                              child: _RentalSearchTile(
                                match: match,
                                onTap: () => context.push(
                                  AppRoutes.rentalCategoryPath(
                                    match.category.id,
                                    subcategoryId: match.subcategory?.id,
                                  ),
                                ),
                              ),
                            );
                          }, childCount: searchResults.length),
                        ),
                      ),
                  ] else
                    SliverPadding(
                      padding: EdgeInsets.symmetric(horizontal: padding),
                      sliver: SliverGrid(
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: OraSpacing.sm,
                              mainAxisSpacing: OraSpacing.sm,
                              childAspectRatio: 1.05,
                            ),
                        delegate: SliverChildBuilderDelegate((context, index) {
                          final category = selectedCategories[index];
                          return LayoutBuilder(
                            builder: (context, constraints) =>
                                IllustratedCategoryCard(
                                  imageAsset:
                                      'assets/marketplace/${category.image}',
                                  title: category.name,
                                  countLine:
                                      '${category.subcategories.length} property types',
                                  badgeIcon: Icons.home_work_outlined,
                                  width: constraints.maxWidth,
                                  height: constraints.maxHeight,
                                  onTap: () => context.push(
                                    AppRoutes.rentalCategoryPath(category.id),
                                  ),
                                ),
                          );
                        }, childCount: selectedCategories.length),
                      ),
                    ),
                  if (nearYouCount > 0)
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        OraSpacing.lg,
                        0,
                        OraSpacing.sm,
                      ),
                      sliver: SliverToBoxAdapter(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Padding(
                              padding: EdgeInsets.only(right: padding),
                              child: const OraSectionHeader(
                                title: 'Places near you',
                              ),
                            ),
                            const SizedBox(height: OraSpacing.sm),
                            SizedBox(
                              height: 212,
                              child: ListView.separated(
                                padding: EdgeInsets.only(right: padding),
                                scrollDirection: Axis.horizontal,
                                itemCount: nearYouCount,
                                separatorBuilder: (_, __) =>
                                    const SizedBox(width: OraSpacing.sm),
                                itemBuilder: (context, index) {
                                  if (index < vendorListings.length) {
                                    final vendor = vendorListings[index];
                                    return RentalListingCard(
                                      width: 300,
                                      height: 200,
                                      model: RentalListingCardModel(
                                        title: vendor.title,
                                        location: vendor.location,
                                        image: vendor.coverImage,
                                        priceLabel: vendor.priceLabel,
                                        availability: vendor.amenities
                                            .take(3)
                                            .join(' · '),
                                        amenities: vendor.amenities,
                                        tag: _subcategoryTag(
                                          categories,
                                          vendor.subcategoryId,
                                        ),
                                        isVerified: true,
                                      ),
                                      onTap: () => openVendorRentalProperty(
                                        context,
                                        vendor,
                                        subcategoryName: _subcategoryTag(
                                          categories,
                                          vendor.subcategoryId,
                                        ),
                                      ),
                                    );
                                  }
                                  final listing =
                                      nearYouListings[index -
                                          vendorListings.length];
                                  return RentalListingCard(
                                    width: 300,
                                    height: 200,
                                    isSample: true,
                                    model: RentalListingCardModel(
                                      title: listing.title,
                                      location: listing.area,
                                      imageAsset: listing.imageAsset,
                                      rating: listing.rating,
                                      reviewCount: listing.reviewCount,
                                      priceLabel: listing.priceLabel,
                                      availability: listing.amenities.join(
                                        ' · ',
                                      ),
                                      amenities: listing.amenities,
                                      tag: listing.tag,
                                    ),
                                    onTap: () => showDemoBookingSheet(context),
                                    onBookmark: () =>
                                        showDemoBookingSheet(context),
                                  );
                                },
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  const SliverToBoxAdapter(
                    child: SizedBox(height: OraSpacing.xxl),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Subcategory id ('houses', 'apartments_flats'…) → display name via the
/// shared catalogue — the browse API returns the id only.
String? _subcategoryTag(List<RentalCategory> categories, String subId) {
  for (final category in categories) {
    for (final sub in category.subcategories) {
      if (sub.id == subId) return sub.name;
    }
  }
  return null;
}

class _RentalHero extends StatelessWidget {
  const _RentalHero();

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(OraRadius.card),
      child: SizedBox(
        height: 168,
        child: Stack(
          fit: StackFit.expand,
          children: [
            const Positioned.fill(
              child: ColoredBox(color: OraColors.primaryMuted),
            ),
            Image.asset(
              'assets/brand/mod_rental.webp',
              cacheWidth: 720,
              fit: BoxFit.cover,
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerRight,
                  end: Alignment.centerLeft,
                  colors: [Colors.transparent, Color(0x73000000)],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(OraSpacing.md),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Find a space that fits',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(
                    'Homes, stays and spaces — all in one place.',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.body(OraColors.onPhotoMuted),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RentalSearchTile extends StatelessWidget {
  const _RentalSearchTile({required this.match, required this.onTap});

  final RentalSearchMatch match;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final title = match.name;
    final subtitle = match.subcategory == null
        ? match.category.blurb
        : match.category.name;
    return Semantics(
      button: true,
      label: '$title, $subtitle',
      onTap: onTap,
      child: Card(
        color: OraColors.surfaceElevated,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(OraRadius.card),
          child: Padding(
            padding: const EdgeInsets.all(OraSpacing.sm),
            child: Row(
              children: [
                const Icon(Icons.home_work_outlined, color: OraColors.teal),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: OraTypography.bodyEmphasis(
                          OraColors.textPrimary,
                        ),
                      ),
                      Text(
                        subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: OraTypography.caption(OraColors.textMuted),
                      ),
                    ],
                  ),
                ),
                const Icon(
                  Icons.chevron_right_rounded,
                  color: OraColors.textMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
