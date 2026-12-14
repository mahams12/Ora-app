import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import 'dart:async';

import '../../../../../app/di/providers.dart';
import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import '../../../data/listing_image_cache.dart';
import '../../../shared/widgets/ora_listing_image.dart';
import 'package:go_router/go_router.dart';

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
      appBar: AppBar(title: const Text('Service')),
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
  bool _busy = false;
  final _galleryController = PageController();
  int _galleryPage = 0;

  @override
  void dispose() {
    _galleryController.dispose();
    super.dispose();
  }

  Future<void> _startChat() async {
    if (_busy) return;
    final started = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => const _InquiryComposer(),
    );
    if (started == null || !mounted) return;
    setState(() => _busy = true);
    try {
      final thread = await ref
          .read(serviceMutationsProvider)
          .sendInquiry(listingId: widget.listing.listingId, body: started);
      if (!mounted) return;
      unawaited(
        context.push(AppRoutes.serviceInquiryPath(thread.threadId)),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ref.read(failureMapperProvider).fromException(error).userMessage,
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _call(String number) async {
    final uri = Uri(scheme: 'tel', path: number);
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  @override
  Widget build(BuildContext context) {
    final listing = widget.listing;
    final reviews = ref.watch(serviceListingReviewsProvider(listing.listingId));
    final padding = Responsive.horizontalPadding(context);
    return ListView(
      padding: const EdgeInsets.only(bottom: OraSpacing.xxl),
      children: [
        if (listing.images.isNotEmpty)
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
        Padding(
          padding: EdgeInsets.fromLTRB(
            padding,
            OraSpacing.md,
            padding,
            0,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                listing.title,
                style: OraTypography.headline(OraColors.textPrimary),
              ),
              const SizedBox(height: OraSpacing.xs),
              Text(
                'PKR ${listing.priceRupees} / ${listing.priceUnit}',
                style: OraTypography.sectionTitle(OraColors.primary),
              ),
              const SizedBox(height: OraSpacing.xs),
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
                  if (listing.ratingCount > 0)
                    Text(
                      '★ ${listing.ratingAvg.toStringAsFixed(1)} '
                      '(${listing.ratingCount})',
                      style: OraTypography.body(OraColors.gold),
                    ),
                ],
              ),
              const SizedBox(height: OraSpacing.md),
              Text(
                listing.description,
                style: OraTypography.body(OraColors.textPrimary),
              ),
              if (listing.features.isNotEmpty) ...[
                const SizedBox(height: OraSpacing.md),
                Wrap(
                  spacing: OraSpacing.xs,
                  runSpacing: OraSpacing.xs,
                  children: [
                    for (final feature in listing.features)
                      Chip(
                        label: Text(
                          feature,
                          style: OraTypography.caption(OraColors.textPrimary),
                        ),
                        backgroundColor: OraColors.surfaceElevated,
                      ),
                  ],
                ),
              ],
              if (listing.timing != null) ...[
                const SizedBox(height: OraSpacing.sm),
                Text(
                  'Availability: ${listing.timing}',
                  style: OraTypography.body(OraColors.textSecondary),
                ),
              ],
              const SizedBox(height: OraSpacing.lg),
              _ProviderSection(
                listing: listing,
                onCall: _call,
                onChat: _startChat,
                chatBusy: _busy,
              ),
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
      ],
    );
  }
}

class _ProviderSection extends ConsumerWidget {
  const _ProviderSection({
    required this.listing,
    required this.onCall,
    required this.onChat,
    required this.chatBusy,
  });

  final ServiceListing listing;
  final Future<void> Function(String) onCall;
  final VoidCallback onChat;
  final bool chatBusy;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profileData = ref.watch(
      serviceProviderProfileProvider(listing.vendorId),
    );
    return Container(
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.surface,
        borderRadius: BorderRadius.circular(OraRadius.lg),
        border: Border.all(color: OraColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InkWell(
            onTap: () => context.push(
              AppRoutes.serviceProviderProfilePath(listing.vendorId),
            ),
            child: Row(
              children: [
                const CircleAvatar(
                  backgroundColor: OraColors.surfaceElevated,
                  child: Icon(Icons.person, color: OraColors.primary),
                ),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        listing.vendorDisplayName ?? 'Service provider',
                        style: OraTypography.title(OraColors.textPrimary),
                      ),
                      profileData.when(
                        loading: () => const SizedBox.shrink(),
                        error: (_, __) => const SizedBox.shrink(),
                        data: (result) =>
                            result.profile.ratingCount > 0
                                ? Text(
                                    '★ ${result.profile.ratingAvg.toStringAsFixed(1)}'
                                    ' (${result.profile.ratingCount} reviews)',
                                    style: OraTypography.caption(
                                      OraColors.textSecondary,
                                    ),
                                  )
                                : Text(
                                    'New on Ora',
                                    style: OraTypography.caption(
                                      OraColors.textSecondary,
                                    ),
                                  ),
                      ),
                    ],
                  ),
                ),
                const Icon(
                  Icons.chevron_right,
                  color: OraColors.textSecondary,
                ),
              ],
            ),
          ),
          const SizedBox(height: OraSpacing.md),
          Row(
            children: [
              Expanded(
                child: OraButton(
                  label: chatBusy ? 'Opening…' : 'Chat',
                  onPressed: chatBusy ? null : onChat,
                  variant: OraButtonVariant.primary,
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: OraButton(
                  label: listing.contactNumber != null ? 'Call' : 'Chat to unlock call',
                  onPressed: listing.contactNumber != null
                      ? () => onCall(listing.contactNumber!)
                      : null,
                  variant: OraButtonVariant.secondary,
                ),
              ),
            ],
          ),
          if (listing.contactNumber == null)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xs),
              child: Text(
                'The provider\'s number is shared after you start a conversation.',
                style: OraTypography.caption(OraColors.textSecondary),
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

class _InquiryComposer extends StatefulWidget {
  const _InquiryComposer();

  @override
  State<_InquiryComposer> createState() => _InquiryComposerState();
}

class _InquiryComposerState extends State<_InquiryComposer> {
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: OraSpacing.md,
        right: OraSpacing.md,
        top: OraSpacing.lg,
        bottom: MediaQuery.of(context).viewInsets.bottom + OraSpacing.lg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Message the provider',
            style: OraTypography.sectionTitle(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.sm),
          TextField(
            controller: _controller,
            maxLines: 4,
            minLines: 2,
            autofocus: true,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(
              hintText: 'Describe what you need, when, and where…',
            ),
          ),
          const SizedBox(height: OraSpacing.md),
          SizedBox(
            width: double.infinity,
            child: OraButton(
              label: 'Start conversation',
              onPressed: () {
                final body = _controller.text.trim();
                if (body.isEmpty) return;
                Navigator.of(context).pop(body);
              },
            ),
          ),
        ],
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
