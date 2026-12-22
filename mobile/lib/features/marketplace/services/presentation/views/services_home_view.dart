import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_elevation.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_floaty.dart';
import '../../../../../app/theme/widgets/ora_section_header.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import 'service_detail_view.dart';
import '../../../shared/demo/demo_listings.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../shared/widgets/marketplace_search_field.dart';
import '../../../shared/widgets/provider_card.dart';
import '../widgets/subcategory_photo_card.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';

class ServicesHomeView extends ConsumerStatefulWidget {
  const ServicesHomeView({super.key});

  @override
  ConsumerState<ServicesHomeView> createState() => _ServicesHomeViewState();
}

class _ServicesHero extends StatelessWidget {
  const _ServicesHero();

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(OraRadius.card),
      child: SizedBox(
        height: 168,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/brand/mod_services.webp',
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
                    'Services',
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(
                    'Book trusted pros for every job.',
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

class _ServicesHomeViewState extends ConsumerState<ServicesHomeView> {
  String _query = '';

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
        error: (error, stackTrace) => const MarketplaceEmptyState(
          title: 'Catalogue unavailable',
          message: 'Please try again later.',
        ),
        data: (data) {
          final vendorListings =
              (ref
                          .watch(
                            serviceListingsProvider(
                              const ServiceBrowseQuery(),
                            ),
                          )
                          .valueOrNull ??
                      const <ServiceListing>[])
                  .take(4)
                  .toList();
          final nearYouProviders = demoEnabled && data.services.isNotEmpty
              ? demoServiceProviders(
                  data.services.first.subcategories.first,
                ).take(2).toList()
              : const <ServiceProviderSummary>[];
          final nearYouCount = vendorListings.length + nearYouProviders.length;
          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 960),
              child: CustomScrollView(
                slivers: [
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        OraSpacing.md,
                        padding,
                        OraSpacing.md,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const _ServicesHero(),
                          const SizedBox(height: OraSpacing.md),
                          MarketplaceSearchField(
                            hintText: 'Search services',
                            onChanged: (value) =>
                                setState(() => _query = value),
                            onSubmitted: (value) {
                              if (value.trim().isNotEmpty) {
                                context.push(
                                  AppRoutes.servicesSearchPath(value.trim()),
                                );
                              }
                            },
                          ),
                          if (_query.trim().isNotEmpty) ...[
                            const SizedBox(height: OraSpacing.xs),
                            Text(
                              'Press search to view matching services.',
                              style: OraTypography.caption(OraColors.textMuted),
                            ),
                          ],
                          const SizedBox(height: OraSpacing.lg),
                          const OraSectionHeader(title: 'Categories'),
                        ],
                      ),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: SizedBox(
                      height: 116,
                      child: ListView.builder(
                        padding: EdgeInsets.symmetric(horizontal: padding),
                        scrollDirection: Axis.horizontal,
                        itemCount: data.services.length + 1,
                        itemBuilder: (context, index) {
                          // Extra tile after the catalogue categories — the
                          // For Events card vendors' event-car listings land on.
                          if (index == data.services.length) {
                            return Padding(
                              padding: const EdgeInsets.only(
                                right: OraSpacing.sm,
                              ),
                              child: _ServiceCategoryTile(
                                category: _forEventsCategory,
                                onTap: () =>
                                    context.push(AppRoutes.servicesForEvents),
                              ),
                            );
                          }
                          final category = data.services[index];
                          return Padding(
                            padding: const EdgeInsets.only(
                              right: OraSpacing.sm,
                            ),
                            child: _ServiceCategoryTile(
                              category: category,
                              onTap: () => context.push(
                                AppRoutes.servicesCategoryPath(category.id),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                  if (nearYouCount > 0)
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        padding,
                        OraSpacing.lg,
                        padding,
                        0,
                      ),
                      sliver: SliverToBoxAdapter(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const OraSectionHeader(title: 'Near you'),
                            const SizedBox(height: OraSpacing.sm),
                            for (
                              var index = 0;
                              index < nearYouCount;
                              index++
                            ) ...[
                              if (index < vendorListings.length)
                                ProviderCard(
                                  model: ServiceProviderSummary(
                                    name: vendorListings[index]
                                            .vendorDisplayName ??
                                        'Service provider',
                                    specialization: vendorListings[index].title,
                                    location: vendorListings[index].city,
                                    photo: vendorListings[index].coverThumb !=
                                            null
                                        ? MarketplaceListing.photoProvider(
                                            vendorListings[index].coverThumb!,
                                            cacheWidth: 600,
                                          )
                                        : null,
                                    rating:
                                        vendorListings[index].ratingCount > 0
                                            ? vendorListings[index].ratingAvg
                                            : null,
                                    reviewCount:
                                        vendorListings[index].ratingCount > 0
                                            ? vendorListings[index].ratingCount
                                            : null,
                                    rate:
                                        'PKR ${vendorListings[index].priceRupees}'
                                        ' / ${vendorListings[index].priceUnit}',
                                    isVerified: true,
                                  ),
                                  onContact: () =>
                                      context.push(
                                    ServiceDetailView.path(
                                      vendorListings[index].listingId,
                                    ),
                                  ),
                                  onViewProfile: () =>
                                      context.push(
                                    ServiceDetailView.path(
                                      vendorListings[index].listingId,
                                    ),
                                  ),
                                )
                              else
                                ProviderCard(
                                  model:
                                      nearYouProviders[index -
                                          vendorListings.length],
                                  isSample: true,
                                  onBookmark: () =>
                                      showDemoBookingSheet(context),
                                  onContact: () =>
                                      showDemoBookingSheet(context),
                                  onViewProfile: () =>
                                      showDemoBookingSheet(context),
                                ),
                              const SizedBox(height: OraSpacing.sm),
                            ],
                          ],
                        ),
                      ),
                    ),
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(
                      0,
                      OraSpacing.lg,
                      0,
                      OraSpacing.xxl,
                    ),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate((context, index) {
                        final category = data.services[index];
                        return Padding(
                          padding: const EdgeInsets.only(bottom: OraSpacing.lg),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Padding(
                                padding: EdgeInsets.symmetric(
                                  horizontal: padding,
                                ),
                                child: OraSectionHeader(
                                  title: category.name,
                                  action: TextButton(
                                    onPressed: () => context.push(
                                      AppRoutes.servicesCategoryPath(
                                        category.id,
                                      ),
                                    ),
                                    child: const Text('See all'),
                                  ),
                                ),
                              ),
                              const SizedBox(height: OraSpacing.sm),
                              SizedBox(
                                height: 124,
                                child: ListView.builder(
                                  key: PageStorageKey<String>(
                                    'services-${category.id}-subcategories',
                                  ),
                                  padding: EdgeInsets.symmetric(
                                    horizontal: padding,
                                  ),
                                  scrollDirection: Axis.horizontal,
                                  itemCount: category.subcategories.length,
                                  itemBuilder: (context, subcategoryIndex) {
                                    final subcategory = category
                                        .subcategories[subcategoryIndex];
                                    return Padding(
                                      padding: const EdgeInsets.only(
                                        right: OraSpacing.sm,
                                      ),
                                      child: SizedBox(
                                        width: 168,
                                        child: SubcategoryPhotoCard(
                                          subcategory: subcategory,
                                          onTap: () => context.push(
                                            AppRoutes.servicesSubcategoryPath(
                                              category.id,
                                              subcategory.id,
                                            ),
                                          ),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                              ),
                            ],
                          ),
                        );
                      }, childCount: data.services.length),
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

final _forEventsCategory = ServiceCategory(
  id: 'for_events',
  name: 'For Events',
  image: 'rides/for_events.webp',
  blurb: 'Cars for events & weddings',
  subcategories: const [],
);

class _ServiceCategoryTile extends StatelessWidget {
  const _ServiceCategoryTile({required this.category, required this.onTap});

  final ServiceCategory category;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(OraRadius.card);
    return Semantics(
      button: true,
      label: category.name,
      onTap: onTap,
      child: OraFloaty(
        child: OraTapScale(
          child: SizedBox(
            width: 96,
            height: 108,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: OraColors.surfaceElevated,
                borderRadius: radius,
                boxShadow: OraElevation.cardShadow,
              ),
              child: Material(
                color: Colors.transparent,
                borderRadius: radius,
                child: InkWell(
                  excludeFromSemantics: true,
                  onTap: onTap,
                  borderRadius: radius,
                  child: Padding(
                    padding: const EdgeInsets.all(OraSpacing.xs),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        OraFloaty(
                          child: Image.asset(
                            'assets/marketplace/${category.image}',
                            width: 44,
                            height: 44,
                            fit: BoxFit.contain,
                            filterQuality: FilterQuality.medium,
                            errorBuilder: (context, error, stackTrace) =>
                                const Icon(
                                  Icons.category_outlined,
                                  size: 26,
                                  color: OraColors.primary,
                                ),
                          ),
                        ),
                        const SizedBox(height: OraSpacing.xs),
                        Text(
                          category.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: OraTypography.caption(OraColors.textPrimary),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
