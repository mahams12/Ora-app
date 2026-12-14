import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import '../../../shared/widgets/ora_listing_image.dart';
import 'service_detail_view.dart';
import 'package:go_router/go_router.dart';

/// Daraz-style seller profile — overall provider rating independent of any
/// single listing, their active listings, and seller-level reviews.
class ServiceProviderProfileView extends ConsumerWidget {
  const ServiceProviderProfileView({required this.vendorId, super.key});

  final String vendorId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(serviceProviderProfileProvider(vendorId));
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(title: const Text('Provider')),
      body: data.when(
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
                      ref.invalidate(serviceProviderProfileProvider(vendorId)),
                ),
              ],
            ),
          ),
        ),
        data: (result) => _ProfileBody(
          profile: result.profile,
          listings: result.listings,
        ),
      ),
    );
  }
}

class _ProfileBody extends ConsumerWidget {
  const _ProfileBody({required this.profile, required this.listings});

  final ServiceProviderProfile profile;
  final List<ServiceListing> listings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reviews = ref.watch(serviceProviderReviewsProvider(profile.vendorId));
    final padding = Responsive.horizontalPadding(context);
    return ListView(
      padding: EdgeInsets.fromLTRB(padding, OraSpacing.md, padding, OraSpacing.xl),
      children: [
        Container(
          padding: const EdgeInsets.all(OraSpacing.md),
          decoration: BoxDecoration(
            color: OraColors.surface,
            borderRadius: BorderRadius.circular(OraRadius.card),
            border: Border.all(color: OraColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                profile.businessName ?? profile.displayName ?? 'Service provider',
                style: OraTypography.headline(OraColors.textPrimary),
              ),
              if (profile.city != null)
                Padding(
                  padding: const EdgeInsets.only(top: OraSpacing.xxs),
                  child: Text(
                    profile.city!,
                    style: OraTypography.body(OraColors.textSecondary),
                  ),
                ),
              const SizedBox(height: OraSpacing.sm),
              Row(
                children: [
                  _Stat(
                    label: 'Rating',
                    value: profile.ratingCount > 0
                        ? '★ ${profile.ratingAvg.toStringAsFixed(1)}'
                        : '—',
                  ),
                  _Stat(label: 'Reviews', value: '${profile.ratingCount}'),
                  _Stat(label: 'Completed jobs', value: '${profile.completedJobs}'),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: OraSpacing.lg),
        Text('Services', style: OraTypography.sectionTitle(OraColors.textPrimary)),
        const SizedBox(height: OraSpacing.xs),
        if (listings.isEmpty)
          Text(
            'No active services right now.',
            style: OraTypography.body(OraColors.textSecondary),
          )
        else
          for (final listing in listings)
            _ListingCard(listing: listing),
        const SizedBox(height: OraSpacing.lg),
        Text('Reviews', style: OraTypography.sectionTitle(OraColors.textPrimary)),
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
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final review in items.take(10))
                      Padding(
                        padding: const EdgeInsets.only(bottom: OraSpacing.sm),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '★' * review.rating + '☆' * (5 - review.rating),
                              style: OraTypography.body(OraColors.gold),
                            ),
                            if (review.text != null && review.text!.isNotEmpty)
                              Text(
                                review.text!,
                                style: OraTypography.body(OraColors.textPrimary),
                              ),
                          ],
                        ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(value, style: OraTypography.title(OraColors.textPrimary)),
          Text(label, style: OraTypography.caption(OraColors.textSecondary)),
        ],
      ),
    );
  }
}

class _ListingCard extends StatelessWidget {
  const _ListingCard({required this.listing});

  final ServiceListing listing;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: OraSpacing.sm),
      color: OraColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(OraRadius.card),
        side: const BorderSide(color: OraColors.border),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.card),
        onTap: () => unawaited(
          context.push(
            ServiceDetailView.path(listing.listingId),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(OraSpacing.sm),
          child: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(OraRadius.input),
                child: SizedBox(
                  width: 64,
                  height: 64,
                  child: OraListingImage(
                    source: listing.coverThumb ??
                        (listing.images.isNotEmpty ? listing.images.first : null),
                    fit: BoxFit.cover,
                  ),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      listing.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.title(OraColors.textPrimary),
                    ),
                    Text(
                      'PKR ${listing.priceRupees} / ${listing.priceUnit}',
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
              if (listing.ratingCount > 0)
                Text(
                  '★ ${listing.ratingAvg.toStringAsFixed(1)}',
                  style: OraTypography.body(OraColors.gold),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
