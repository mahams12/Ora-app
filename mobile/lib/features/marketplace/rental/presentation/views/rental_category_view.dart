import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/recent/recent_activity.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';
import '../../../shared/demo/demo_listings.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../shared/widgets/marketplace_search_field.dart';
import '../../../shared/widgets/rental_listing_card.dart';
import 'rental_property_detail_view.dart';

class RentalCategoryView extends ConsumerStatefulWidget {
  const RentalCategoryView({
    required this.categoryId,
    this.subcategoryId,
    super.key,
  });

  final String categoryId;
  final String? subcategoryId;

  @override
  ConsumerState<RentalCategoryView> createState() => _RentalCategoryViewState();
}

class _RentalCategoryViewState extends ConsumerState<RentalCategoryView> {
  String _query = '';
  // Debounced copy of _query sent to the browse API's `q` token search;
  // _query still narrows the rendered list instantly on each keystroke.
  String _serverQuery = '';
  Timer? _debounce;
  // Pages fetched after page 1 via the browse API's `nextCursor`.
  final List<MarketplaceListing> _extra = [];
  String? _extraCursor;
  bool _loadingMore = false;
  String? _recordedActivityKey;

  @override
  void didUpdateWidget(covariant RentalCategoryView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.categoryId != widget.categoryId ||
        oldWidget.subcategoryId != widget.subcategoryId) {
      _query = '';
      _serverQuery = '';
      _extra.clear();
      _extraCursor = null;
      _recordedActivityKey = null;
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _onQueryChanged(String value) {
    setState(() => _query = value);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      final q = value.trim();
      if (q != _serverQuery) {
        setState(() {
          _serverQuery = q;
          _extra.clear();
          _extraCursor = null;
        });
      }
    });
  }

  Future<void> _loadMore(String? firstPageCursor) async {
    final cursor = _extra.isEmpty ? firstPageCursor : _extraCursor;
    if (cursor == null || _loadingMore) return;
    setState(() => _loadingMore = true);
    try {
      final page = await ref
          .read(marketplaceApiProvider)
          .publishedListings(
            type: 'rental',
            categoryId: widget.categoryId,
            subcategoryId: widget.subcategoryId,
            q: _serverQuery.isEmpty ? null : _serverQuery,
            cursor: cursor,
            context: ref.read(apiClientProvider).newContext(),
          );
      if (!mounted) return;
      setState(() {
        _extra.addAll(page.items);
        _extraCursor = page.nextCursor;
        _loadingMore = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingMore = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not load more listings — try again.'),
        ),
      );
    }
  }

  String? _subcategoryName(RentalCategory category, String subcategoryId) {
    for (final sub in category.subcategories) {
      if (sub.id == subcategoryId) return sub.name;
    }
    return null;
  }

  void _recordActivity(
    RentalCategory category,
    RentalSubcategory? subcategory,
  ) {
    final activityKey = '${category.id}:${subcategory?.id ?? ''}';
    if (_recordedActivityKey == activityKey) return;
    _recordedActivityKey = activityKey;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref
          .read(recentActivityProvider.notifier)
          .record(
            RecentActivity(
              kind: RecentActivityKind.rental,
              id: activityKey,
              title: subcategory?.name ?? category.name,
              subtitle: 'Rental',
              imageAsset:
                  'assets/marketplace/${subcategory?.image ?? category.image}',
              route: AppRoutes.rentalCategoryPath(
                category.id,
                subcategoryId: subcategory?.id,
              ),
              atMs: DateTime.now().millisecondsSinceEpoch,
            ),
          );
    });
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
          final category = data.rentalCategory(widget.categoryId);
          if (category == null) {
            return const MarketplaceEmptyState(title: 'Category not found');
          }
          RentalSubcategory? selectedSubcategory;
          for (final subcategory in category.subcategories) {
            if (subcategory.id == widget.subcategoryId) {
              selectedSubcategory = subcategory;
              break;
            }
          }
          if (widget.subcategoryId != null && selectedSubcategory == null) {
            return const MarketplaceEmptyState(
              title: 'Property type not found',
            );
          }
          _recordActivity(category, selectedSubcategory);
          final query = _query.trim().toLowerCase();
          // Vendor-posted properties under their exact category + property
          // type — the browse API applies categoryId/propertyType/q.
          final publishedQuery = PublishedQuery(
            type: 'rental',
            categoryId: widget.categoryId,
            subcategoryId: widget.subcategoryId,
            q: _serverQuery.isEmpty ? null : _serverQuery,
          );
          final published = ref.watch(
            publishedListingsProvider(publishedQuery),
          );
          final vendors = [
            for (final listing in [
              ...?published.valueOrNull?.items,
              ..._extra,
            ])
              if (query.isEmpty ||
                  '${listing.vendorName} ${listing.title} '
                          '${listing.subcategoryName} ${listing.location} '
                          '${listing.amenities.join(' ')}'
                      .toLowerCase()
                      .contains(query))
                listing,
          ];
          final nextCursor = _extra.isEmpty
              ? published.valueOrNull?.nextCursor
              : _extraCursor;
          final visibleSubcategories = category.subcategories
              .where((item) {
                if (query.isEmpty) return true;
                return '${item.name} ${item.keywords.join(' ')}'
                    .toLowerCase()
                    .contains(query);
              })
              .toList(growable: false);
          final List<DemoRentalListing> listings = demoEnabled
              ? demoRentalListings(category, subId: widget.subcategoryId)
                    .where((listing) {
                      if (query.isEmpty) return true;
                      var subcategoryName = '';
                      for (final item in category.subcategories) {
                        if (item.id == listing.subcategoryId) {
                          subcategoryName = item.name;
                          break;
                        }
                      }
                      return [
                        listing.title,
                        listing.area,
                        listing.amenities.join(' '),
                        subcategoryName,
                      ].join(' ').toLowerCase().contains(query);
                    })
                    .toList(growable: false)
              : const <DemoRentalListing>[];
          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.md,
                      padding,
                      OraSpacing.sm,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: _RentalCategoryHero(category: category),
                    ),
                  ),
                  SliverPadding(
                    padding: EdgeInsets.symmetric(horizontal: padding),
                    sliver: SliverToBoxAdapter(
                      child: Row(
                        children: [
                          Expanded(
                            child: MarketplaceSearchField(
                              hintText: 'Search stays and properties',
                              onChanged: _onQueryChanged,
                            ),
                          ),
                          const SizedBox(width: OraSpacing.xs),
                          const Chip(
                            avatar: Icon(
                              Icons.location_on_outlined,
                              size: 16,
                              color: OraColors.gold,
                            ),
                            label: Text('Lahore'),
                            visualDensity: VisualDensity.compact,
                          ),
                        ],
                      ),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: SizedBox(
                      height: 52,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(
                          horizontal: padding,
                          vertical: OraSpacing.xs,
                        ),
                        scrollDirection: Axis.horizontal,
                        itemCount: category.subcategories.length + 1,
                        separatorBuilder: (_, __) =>
                            const SizedBox(width: OraSpacing.xs),
                        itemBuilder: (context, index) {
                          final subcategory = index == 0
                              ? null
                              : category.subcategories[index - 1];
                          final selected = subcategory == null
                              ? selectedSubcategory == null
                              : selectedSubcategory?.id == subcategory.id;
                          return ChoiceChip(
                            label: Text(subcategory?.name ?? 'All'),
                            selected: selected,
                            onSelected: (_) => context.push(
                              AppRoutes.rentalCategoryPath(
                                category.id,
                                subcategoryId: subcategory?.id,
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.xs,
                      padding,
                      OraSpacing.md,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: Text(
                        'Property types',
                        style: OraTypography.title(OraColors.textPrimary),
                      ),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: SizedBox(
                      height: 142,
                      child: ListView.separated(
                        padding: EdgeInsets.symmetric(horizontal: padding),
                        scrollDirection: Axis.horizontal,
                        itemCount: visibleSubcategories.length,
                        separatorBuilder: (_, __) =>
                            const SizedBox(width: OraSpacing.sm),
                        itemBuilder: (context, index) {
                          final subcategory = visibleSubcategories[index];
                          return SizedBox(
                            width: 176,
                            child: _RentalSubcategoryPhotoCard(
                              category: category,
                              subcategory: subcategory,
                              selected:
                                  selectedSubcategory?.id == subcategory.id,
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.lg,
                      padding,
                      OraSpacing.xs,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: Text(
                        selectedSubcategory == null
                            ? 'Places near you'
                            : '${selectedSubcategory.name} near you',
                        style: OraTypography.title(OraColors.textPrimary),
                      ),
                    ),
                  ),
                  if (published.isLoading && !published.hasValue)
                    const SliverPadding(
                      padding: EdgeInsets.all(OraSpacing.lg),
                      sliver: SliverToBoxAdapter(
                        child: Center(child: CircularProgressIndicator()),
                      ),
                    )
                  else if (published.hasError && !published.hasValue)
                    SliverPadding(
                      padding: EdgeInsets.symmetric(horizontal: padding),
                      sliver: SliverToBoxAdapter(
                        child: Column(
                          children: [
                            const MarketplaceEmptyState(
                              title: 'Could not load listings',
                              message:
                                  'Check your connection and try again.',
                              icon: Icons.cloud_off_outlined,
                            ),
                            TextButton(
                              onPressed: () => ref.invalidate(
                                publishedListingsProvider(publishedQuery),
                              ),
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      ),
                    )
                  else if (vendors.isEmpty && !demoEnabled)
                    SliverPadding(
                      padding: EdgeInsets.symmetric(horizontal: padding),
                      sliver: SliverToBoxAdapter(
                        child: MarketplaceEmptyState(
                          title: 'No verified listings yet',
                          message: selectedSubcategory == null
                              ? 'Verified properties will appear here when '
                                    'available.'
                              : 'There are no verified '
                                    '${selectedSubcategory.name.toLowerCase()} '
                                    'listings yet.',
                          icon: Icons.home_work_outlined,
                        ),
                      ),
                    )
                  else if (vendors.isEmpty && listings.isEmpty)
                    SliverPadding(
                      padding: EdgeInsets.symmetric(horizontal: padding),
                      sliver: const SliverToBoxAdapter(
                        child: MarketplaceEmptyState(
                          title: 'No properties match',
                          message: 'Try another property type or search.',
                          icon: Icons.search_off_rounded,
                        ),
                      ),
                    )
                  else
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        OraSpacing.xs,
                        padding,
                        OraSpacing.xxl,
                      ),
                      sliver: SliverList(
                        delegate: SliverChildBuilderDelegate((context, index) {
                          if (index < vendors.length) {
                            final vendor = vendors[index];
                            return Padding(
                              padding: const EdgeInsets.only(
                                bottom: OraSpacing.sm,
                              ),
                              child: RentalListingCard(
                                model: RentalListingCardModel(
                                  title: vendor.title,
                                  location: vendor.location,
                                  image: vendor.coverImage,
                                  priceLabel: vendor.priceLabel,
                                  amenities: vendor.amenities,
                                  tag: _subcategoryName(
                                    category,
                                    vendor.subcategoryId,
                                  ),
                                  isVerified: true,
                                ),
                                width: double.infinity,
                                height: 190,
                                horizontal: true,
                                onTap: () => openVendorRentalProperty(
                                  context,
                                  vendor,
                                  subcategoryName: _subcategoryName(
                                    category,
                                    vendor.subcategoryId,
                                  ),
                                ),
                              ),
                            );
                          }
                          final listing = listings[index - vendors.length];
                          return Padding(
                            padding: const EdgeInsets.only(
                              bottom: OraSpacing.sm,
                            ),
                            child: RentalListingCard(
                              model: RentalListingCardModel(
                                title: listing.title,
                                location: listing.area,
                                imageAsset: listing.imageAsset,
                                rating: listing.rating,
                                reviewCount: listing.reviewCount,
                                priceLabel: listing.priceLabel,
                                amenities: listing.amenities,
                                tag: listing.tag,
                              ),
                              width: double.infinity,
                              height: 190,
                              horizontal: true,
                              isSample: true,
                              onTap: () => showDemoBookingSheet(context),
                              onBookmark: () => showDemoBookingSheet(context),
                            ),
                          );
                        }, childCount: vendors.length + listings.length),
                      ),
                    ),
                  if (nextCursor != null)
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        0,
                        padding,
                        OraSpacing.xxl,
                      ),
                      sliver: SliverToBoxAdapter(
                        child: Center(
                          child: _loadingMore
                              ? const Padding(
                                  padding: EdgeInsets.all(OraSpacing.sm),
                                  child: CircularProgressIndicator(),
                                )
                              : TextButton.icon(
                                  onPressed: () => _loadMore(
                                    published.valueOrNull?.nextCursor,
                                  ),
                                  icon: const Icon(
                                    Icons.expand_more_rounded,
                                  ),
                                  label: const Text('Load more'),
                                ),
                        ),
                      ),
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

class _RentalCategoryHero extends StatelessWidget {
  const _RentalCategoryHero({required this.category});

  final RentalCategory category;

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
              'assets/marketplace/${category.image}',
              cacheWidth: 960,
              fit: BoxFit.contain,
              errorBuilder: (context, error, stackTrace) =>
                  const ColoredBox(color: OraColors.navyElevated),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerRight,
                  end: Alignment.centerLeft,
                  colors: [Colors.transparent, OraColors.photoScrimStrong],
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
                    '${category.name} near me',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(
                    category.blurb,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.caption(OraColors.onPhotoMuted),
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

class _RentalSubcategoryPhotoCard extends StatelessWidget {
  const _RentalSubcategoryPhotoCard({
    required this.category,
    required this.subcategory,
    required this.selected,
  });

  final RentalCategory category;
  final RentalSubcategory subcategory;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(OraRadius.card);
    return Semantics(
      button: true,
      label: subcategory.name,
      onTap: () => context.push(
        AppRoutes.rentalCategoryPath(
          category.id,
          subcategoryId: subcategory.id,
        ),
      ),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: radius,
          border: Border.all(
            color: selected ? OraColors.gold : OraColors.border,
            width: selected ? 2 : 1,
          ),
        ),
        child: ClipRRect(
          borderRadius: radius,
          child: Material(
            color: OraColors.navyElevated,
            child: InkWell(
              excludeFromSemantics: true,
              onTap: () => context.push(
                AppRoutes.rentalCategoryPath(
                  category.id,
                  subcategoryId: subcategory.id,
                ),
              ),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  const Positioned.fill(
                    child: ColoredBox(color: OraColors.primaryMuted),
                  ),
                  Image.asset(
                    'assets/marketplace/${subcategory.image ?? category.image}',
                    cacheWidth: 440,
                    fit: BoxFit.contain,
                    errorBuilder: (context, error, stackTrace) =>
                        const ColoredBox(color: OraColors.surfaceStrong),
                  ),
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          OraColors.photoScrimStrong,
                        ],
                      ),
                    ),
                  ),
                  Positioned(
                    left: OraSpacing.sm,
                    right: OraSpacing.sm,
                    bottom: OraSpacing.sm,
                    child: Text(
                      subcategory.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.bodyEmphasis(OraColors.onPhoto),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
