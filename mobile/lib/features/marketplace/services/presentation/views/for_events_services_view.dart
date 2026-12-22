import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../shared/widgets/provider_card.dart';
import '../widgets/subcategory_photo_card.dart';
import 'service_detail_view.dart';

/// "For Events" landing — cars vendors have listed for events (with driver,
/// decorated, group transport…). Same look and flow as a regular services
/// category: subcategory grid → provider cards → listing detail → chat.
/// Not a catalogue category — listings surface via browse queries.
class ForEventsServicesView extends StatelessWidget {
  const ForEventsServicesView({super.key});

  @override
  Widget build(BuildContext context) {
    final padding = Responsive.horizontalPadding(context);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Services')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.services,
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: EdgeInsets.fromLTRB(
                  padding,
                  OraSpacing.md,
                  padding,
                  OraSpacing.sm,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'For Events',
                      style: OraTypography.headline(OraColors.textPrimary),
                    ),
                    const SizedBox(height: OraSpacing.xs),
                    Text(
                      'Cars for weddings & events — self-drive, decorated '
                      'or chauffeur-driven.',
                      style: OraTypography.body(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: GridView.builder(
                  padding: EdgeInsets.fromLTRB(
                    padding,
                    0,
                    padding,
                    OraSpacing.lg,
                  ),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: OraSpacing.sm,
                    mainAxisSpacing: OraSpacing.sm,
                    childAspectRatio: 168 / 124,
                  ),
                  itemCount: _forEventsSubs.length,
                  itemBuilder: (context, index) {
                    final sub = _forEventsSubs[index];
                    return SubcategoryPhotoCard(
                      subcategory: ServiceSubcategory(
                        id: sub.id,
                        name: sub.name,
                        keywords: const [],
                        image: sub.image,
                      ),
                      onTap: () => context.push(
                        AppRoutes.servicesForEventsSubPath(sub.id),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Providers list for one For Events subcategory — same card layout as
/// [ServiceProvidersView], sourced via the sub's browse query.
class ForEventsSubcategoryView extends ConsumerWidget {
  const ForEventsSubcategoryView({required this.subId, super.key});

  final String subId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sub = _forEventsSubById(subId);
    final padding = Responsive.horizontalPadding(context);
    if (sub == null) {
      return Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(title: const Text('For Events')),
        body: const MarketplaceEmptyState(title: 'Category not found'),
      );
    }
    final published = ref.watch(
      serviceListingsProvider(ServiceBrowseQuery(q: sub.query)),
    );
    final listings = published.valueOrNull ?? const <ServiceListing>[];
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('For Events')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.services,
      ),
      body: Center(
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
                sliver: SliverToBoxAdapter(child: _ForEventsHero(sub: sub)),
              ),
              if (published.isLoading)
                const SliverFillRemaining(
                  hasScrollBody: false,
                  child: Center(child: CircularProgressIndicator()),
                )
              else if (listings.isEmpty)
                const SliverFillRemaining(
                  hasScrollBody: false,
                  child: MarketplaceEmptyState(
                    title: 'No verified providers yet',
                    message:
                        'Verified cars for events will appear here when '
                        'available.',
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
                      final listing = listings[index];
                      return Padding(
                        padding: const EdgeInsets.only(bottom: OraSpacing.sm),
                        child: ProviderCard(
                          model: ServiceProviderSummary(
                            name:
                                listing.vendorDisplayName ??
                                'Service provider',
                            specialization: listing.title,
                            location: listing.city,
                            photo: listing.coverThumb != null
                                ? MarketplaceListing.photoProvider(
                                    listing.coverThumb!,
                                    cacheWidth: 600,
                                  )
                                : null,
                            rating: listing.ratingCount > 0
                                ? listing.ratingAvg
                                : null,
                            reviewCount: listing.ratingCount > 0
                                ? listing.ratingCount
                                : null,
                            rate:
                                'PKR ${listing.priceRupees} / ${listing.priceUnit}',
                            isVerified: true,
                          ),
                          onContact: () => context.push(
                            ServiceDetailView.path(listing.listingId),
                          ),
                          onViewProfile: () => context.push(
                            ServiceDetailView.path(listing.listingId),
                          ),
                        ),
                      );
                    }, childCount: listings.length),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ForEventsSub {
  const _ForEventsSub({
    required this.id,
    required this.name,
    required this.blurb,
    required this.image,
    required this.query,
  });

  final String id;
  final String name;
  final String blurb;
  final String image;
  final String query;
}

const _forEventsSubs = <_ForEventsSub>[
  _ForEventsSub(
    id: 'only_car',
    name: 'Only car',
    blurb: 'Self-drive cars for your event',
    image: 'rides/ac.webp',
    query: 'car',
  ),
  _ForEventsSub(
    id: 'car_decor',
    name: 'Car with decor',
    blurb: 'Decorated cars for weddings',
    image: 'rides/for_events.webp',
    query: 'decor',
  ),
  _ForEventsSub(
    id: 'car_driver',
    name: 'Car with driver',
    blurb: 'Chauffeur-driven cars',
    image: 'rides/business_class.webp',
    query: 'driver',
  ),
  _ForEventsSub(
    id: 'car_decor_driver',
    name: 'Car with decor & driver',
    blurb: 'Fully dressed cars with chauffeur',
    image: 'rides/premium.webp',
    query: 'decor driver',
  ),
];

_ForEventsSub? _forEventsSubById(String subId) {
  for (final sub in _forEventsSubs) {
    if (sub.id == subId) return sub;
  }
  return null;
}

class _ForEventsHero extends StatelessWidget {
  const _ForEventsHero({required this.sub});

  final _ForEventsSub sub;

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
              'assets/marketplace/${sub.image}',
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
                    sub.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(
                    sub.blurb,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: OraColors.onPhotoMuted),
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
