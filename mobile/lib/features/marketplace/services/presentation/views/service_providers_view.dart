import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../../super_app/recent/recent_activity.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import 'service_detail_view.dart';
import '../../../shared/demo/demo_listings.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../shared/widgets/provider_card.dart';
import 'package:go_router/go_router.dart';

class ServiceProvidersView extends ConsumerStatefulWidget {
  const ServiceProvidersView({
    required this.categoryId,
    required this.subcategoryId,
    this.providers = const [],
    this.previewBannerLabel,
    super.key,
  });

  final String categoryId;
  final String subcategoryId;
  final List<ServiceProviderSummary> providers;
  final String? previewBannerLabel;

  @override
  ConsumerState<ServiceProvidersView> createState() =>
      _ServiceProvidersViewState();
}

class _ServiceProvidersViewState extends ConsumerState<ServiceProvidersView> {
  String? _recordedSubcategoryKey;

  @override
  void didUpdateWidget(covariant ServiceProvidersView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.categoryId != widget.categoryId ||
        oldWidget.subcategoryId != widget.subcategoryId) {
      _recordedSubcategoryKey = null;
    }
  }

  void _recordActivity(
    ServiceCategory category,
    ServiceSubcategory subcategory,
  ) {
    final activityKey = '${category.id}:${subcategory.id}';
    if (_recordedSubcategoryKey == activityKey) return;
    _recordedSubcategoryKey = activityKey;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref
          .read(recentActivityProvider.notifier)
          .record(
            RecentActivity(
              kind: RecentActivityKind.service,
              id: activityKey,
              title: subcategory.name,
              subtitle: 'Services',
              imageAsset: 'assets/marketplace/${subcategory.image}',
              route: AppRoutes.servicesSubcategoryPath(
                category.id,
                subcategory.id,
              ),
              atMs: DateTime.now().millisecondsSinceEpoch,
            ),
          );
    });
  }

  @override
  Widget build(BuildContext context) {
    final catalogue = ref.watch(catalogueProvider);
    final demoEnabled = ref.watch(demoListingsEnabledProvider);
    final padding = Responsive.horizontalPadding(context);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Services')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.services,
      ),
      body: catalogue.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stackTrace) =>
            const MarketplaceEmptyState(title: 'Catalogue unavailable'),
        data: (data) {
          final category = data.serviceCategory(widget.categoryId);
          ServiceSubcategory? subcategory;
          if (category != null) {
            for (final item in category.subcategories) {
              if (item.id == widget.subcategoryId) {
                subcategory = item;
                break;
              }
            }
          }
          if (category == null || subcategory == null) {
            return const MarketplaceEmptyState(title: 'Service not found');
          }
          _recordActivity(category, subcategory);
          // Vendor-posted services surface first under their exact
          // category/subcategory, ahead of any demo/sample listings.
          final published = ref.watch(
            serviceListingsProvider(
              ServiceBrowseQuery(
                categoryId: widget.categoryId,
                subcategoryId: widget.subcategoryId,
              ),
            ),
          );
          final vendorListings = published.valueOrNull ?? const <ServiceListing>[];
          final visibleProviders = [
            for (final listing in vendorListings)
              ServiceProviderSummary(
                name: listing.vendorDisplayName ?? 'Service provider',
                specialization: listing.title,
                location: listing.city,
                photo: listing.coverThumb != null
                    ? MarketplaceListing.photoProvider(
                        listing.coverThumb!,
                        cacheWidth: 600,
                      )
                    : null,
                rating: listing.ratingCount > 0 ? listing.ratingAvg : null,
                reviewCount: listing.ratingCount > 0 ? listing.ratingCount : null,
                rate:
                    'PKR ${listing.priceRupees} / ${listing.priceUnit}',
                isVerified: true,
              ),
            ...widget.providers.isNotEmpty
                ? widget.providers
                : demoEnabled
                ? demoServiceProviders(subcategory)
                : const <ServiceProviderSummary>[],
          ];
          final isSample = demoEnabled;
          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: CustomScrollView(
                slivers: [
                  if (widget.previewBannerLabel != null)
                    SliverToBoxAdapter(
                      child: Container(
                        margin: EdgeInsets.fromLTRB(
                          padding,
                          OraSpacing.md,
                          padding,
                          0,
                        ),
                        padding: const EdgeInsets.all(OraSpacing.sm),
                        decoration: BoxDecoration(
                          color: OraColors.warning,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          widget.previewBannerLabel!,
                          style: const TextStyle(
                            color: OraColors.onPhoto,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.md,
                      padding,
                      OraSpacing.sm,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: _ServiceProviderHero(subcategory: subcategory),
                    ),
                  ),
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(
                      padding,
                      OraSpacing.xs,
                      padding,
                      OraSpacing.sm,
                    ),
                    sliver: SliverToBoxAdapter(
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: OraSpacing.xs,
                        runSpacing: OraSpacing.xs,
                        children: [
                          Text(
                            'Find experts',
                            style: OraTypography.title(OraColors.textPrimary),
                          ),
                          const FilterChip(
                            label: Text('Sort'),
                            selected: false,
                            onSelected: null,
                          ),
                          const FilterChip(
                            label: Text('Filter'),
                            selected: false,
                            onSelected: null,
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (visibleProviders.isEmpty)
                    SliverFillRemaining(
                      hasScrollBody: false,
                      child: MarketplaceEmptyState(
                        title: 'No verified providers yet',
                        message:
                            'Verified providers for ${subcategory.name} will '
                            'appear here when available.',
                        icon: Icons.people_outline_rounded,
                      ),
                    )
                  else
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        OraSpacing.xs,
                        padding,
                        OraSpacing.xl,
                      ),
                      sliver: SliverList(
                        delegate: SliverChildBuilderDelegate((context, index) {
                          final provider = visibleProviders[index];
                          final isVendor = index < vendorListings.length;
                          final sample = isSample && !isVendor;
                          final listing = isVendor
                              ? vendorListings[index]
                              : null;
                          return Padding(
                            padding: const EdgeInsets.only(
                              bottom: OraSpacing.sm,
                            ),
                            child: ProviderCard(
                              model: provider,
                              isSample: sample,
                              onBookmark: sample
                                  ? () => showDemoBookingSheet(context)
                                  : null,
                              onContact: sample
                                  ? () => showDemoBookingSheet(context)
                                  : listing == null
                                  ? null
                                  : () => context.push(
                                      ServiceDetailView.path(
                                        listing.listingId,
                                      ),
                                    ),
                              onViewProfile: sample
                                  ? () => showDemoBookingSheet(context)
                                  : listing == null
                                  ? null
                                  : () => context.push(
                                      ServiceDetailView.path(
                                        listing.listingId,
                                      ),
                                    ),
                            ),
                          );
                        }, childCount: visibleProviders.length),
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

class _ServiceProviderHero extends StatelessWidget {
  const _ServiceProviderHero({required this.subcategory});

  final ServiceSubcategory subcategory;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(OraRadius.card),
      child: SizedBox(
        height: 172,
        child: Stack(
          fit: StackFit.expand,
          children: [
            const Positioned.fill(
              child: ColoredBox(color: OraColors.primaryMuted),
            ),
            Image.asset(
              'assets/marketplace/${subcategory.image}',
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
                    'Find expert ${subcategory.name}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  const Text(
                    'Local service providers',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: OraColors.onPhotoMuted),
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
