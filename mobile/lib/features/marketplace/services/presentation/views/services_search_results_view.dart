import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../catalogue/catalogue_search.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import 'service_detail_view.dart';
import '../widgets/service_subcategory_icons.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';

class ServicesSearchResultsView extends ConsumerWidget {
  const ServicesSearchResultsView({required this.query, super.key});

  final String query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final catalogue = ref.watch(catalogueProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Service search')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.services,
      ),
      body: catalogue.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stackTrace) =>
            const MarketplaceEmptyState(title: 'Catalogue unavailable'),
        data: (data) {
          final results = CatalogueSearch.search(data, query).services;
          if (results.isEmpty) {
            return const MarketplaceEmptyState(title: 'No matching services');
          }
          final grouped = <String, List<ServiceSearchMatch>>{};
          for (final match in results) {
            grouped.putIfAbsent(match.category.id, () => []).add(match);
          }
          return Column(
            children: [
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.fromLTRB(
                    OraSpacing.md,
                    OraSpacing.md,
                    OraSpacing.md,
                    OraSpacing.sm,
                  ),
                  itemCount: grouped.length,
                  itemBuilder: (context, index) {
                    final matches = grouped.values.elementAt(index);
                    final category = matches.first.category;
                    return Card(
                      color: OraColors.navyElevated,
                      child: Padding(
                        padding: const EdgeInsets.all(OraSpacing.sm),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              category.name,
                              style: OraTypography.bodyEmphasis(
                                OraColors.textPrimary,
                              ),
                            ),
                            const SizedBox(height: OraSpacing.xxs),
                            for (final match in matches)
                              _SearchResultTile(match: match),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
              _ProviderResults(query: query),
            ],
          );
        },
      ),
    );
  }
}

/// Live provider listings matching the query via the services browse
/// endpoint (`q` token search server-side). Renders above the catalogue
/// shortcuts so customers reach real providers first.
class _ProviderResults extends ConsumerWidget {
  const _ProviderResults({required this.query});

  final String query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final results = ref.watch(
      serviceListingsProvider(ServiceBrowseQuery(q: query)),
    );
    final items = results.valueOrNull ?? const <ServiceListing>[];
    if (items.isEmpty) {
      return const SizedBox.shrink();
    }
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(
        OraSpacing.md,
        0,
        OraSpacing.md,
        OraSpacing.md,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Providers',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          for (final listing in items.take(6))
            Card(
              margin: const EdgeInsets.only(bottom: OraSpacing.xs),
              color: OraColors.surface,
              child: ListTile(
                leading: listing.coverThumb != null
                    ? CircleAvatar(
                        backgroundImage: MarketplaceListing.photoProvider(
                          listing.coverThumb!,
                          cacheWidth: 200,
                        ),
                      )
                    : const CircleAvatar(
                        child: Icon(Icons.handyman_outlined),
                      ),
                title: Text(
                  listing.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(
                  '${listing.city} · PKR ${listing.priceRupees}'
                  ' / ${listing.priceUnit}'
                  '${listing.ratingCount > 0 ? ' · ★ ${listing.ratingAvg.toStringAsFixed(1)}' : ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: const Icon(
                  Icons.chevron_right_rounded,
                  color: OraColors.textMuted,
                ),
                onTap: () => context.push(
                  ServiceDetailView.path(listing.listingId),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _SearchResultTile extends StatelessWidget {
  const _SearchResultTile({required this.match});

  final ServiceSearchMatch match;

  @override
  Widget build(BuildContext context) {
    final subcategory = match.subcategory;
    final label = subcategory?.name ?? match.category.name;
    return Semantics(
      button: true,
      label: '$label, ${match.category.name}',
      child: ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(
          subcategory == null
              ? Icons.category_outlined
              : serviceSubcategoryIcon(subcategory.id),
          color: OraColors.info,
        ),
        title: Text(label),
        subtitle: subcategory == null
            ? Text('${match.category.subcategories.length} services')
            : null,
        trailing: const Icon(
          Icons.chevron_right_rounded,
          color: OraColors.textMuted,
        ),
        onTap: () => context.push(
          subcategory == null
              ? AppRoutes.servicesCategoryPath(match.category.id)
              : AppRoutes.servicesSubcategoryPath(
                  match.category.id,
                  subcategory.id,
                ),
        ),
      ),
    );
  }
}
