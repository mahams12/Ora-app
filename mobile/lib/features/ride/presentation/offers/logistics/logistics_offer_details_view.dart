import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../core/media/adaptive_image.dart';
import '../../../../../core/network/request_context.dart';
import '../../../domain/entities/ride.dart';
import '../../../domain/models/cargo_draft.dart';
import '../../view_models/offers_inbox_view_model.dart';
import '../offer_display.dart';
import 'logistics_offer_snapshot.dart';
import 'logistics_reviews_data_source.dart';

final _reviewsDataSourceProvider = Provider<LogisticsReviewsDataSource>(
  (ref) => LogisticsReviewsDataSource(ref.watch(apiClientProvider)),
);

/// Logistics Offer Details — dedicated screen for one partner offer on an
/// Ora Move request. Real vehicle photo, partner identity, vehicle facts,
/// offer terms and the partner's genuine customer reviews.
class LogisticsOfferDetailsView extends ConsumerStatefulWidget {
  const LogisticsOfferDetailsView({
    required this.rideId,
    required this.offerId,
    super.key,
  });

  final String rideId;
  final String offerId;

  @override
  ConsumerState<LogisticsOfferDetailsView> createState() =>
      _LogisticsOfferDetailsViewState();
}

class _LogisticsOfferDetailsViewState
    extends ConsumerState<LogisticsOfferDetailsView> {
  LogisticsReviewsPage? _reviews;
  Object? _reviewsError;
  Timer? _reviewsPoll;
  int _lastOfferFingerprint = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_loadReviews());
    // Reviews ride on the same realtime mechanism as the offers inbox:
    // HTTP polling, refreshed whenever the underlying offer data changes and
    // on a slow cadence while this screen is visible.
    _reviewsPoll = Timer.periodic(const Duration(seconds: 5), (_) {
      unawaited(_loadReviews(quiet: true));
    });
  }

  @override
  void dispose() {
    _reviewsPoll?.cancel();
    super.dispose();
  }

  RideOffer? _offer() {
    final offers = ref.read(offersInboxViewModelProvider(widget.rideId)).offers;
    for (final o in offers) {
      if (o.offerId == widget.offerId) return o;
    }
    return null;
  }

  Future<void> _loadReviews({bool quiet = false}) async {
    final offer = _offer();
    if (offer == null) return;
    try {
      final page = await ref
          .read(_reviewsDataSourceProvider)
          .getDriverReviews(
            driverId: offer.driverId,
            context: RequestContext(requestId: const Uuid().v4()),
          );
      if (!mounted) return;
      setState(() {
        _reviews = page;
        _reviewsError = null;
      });
    } catch (err) {
      if (!mounted || quiet) return;
      setState(() => _reviewsError = err);
    }
  }

  Future<void> _accept() async {
    await ref
        .read(offersInboxViewModelProvider(widget.rideId).notifier)
        .selectOffer(widget.offerId);
    if (!mounted) return;
    final phase = ref.read(offersInboxViewModelProvider(widget.rideId)).phase;
    if (phase == OffersInboxPhase.assigned) {
      Navigator.of(context).pop();
    }
  }

  void _openCounterSheet(RideOffer offer, Ride? ride) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: OraColors.surfaceElevated,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) {
        return _CounterOfferSheet(
          rideId: widget.rideId,
          partnerAmountMinor: offer.amountMinor,
          currency: offer.currency,
          currentPassengerOfferMinor: ride?.passengerOfferMinor,
          onSubmitted: (amountMinor) {
            Navigator.of(sheetContext).pop();
            unawaited(_submitCounter(amountMinor));
          },
        );
      },
    );
  }

  Future<void> _submitCounter(int amountMinor) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(rideRepositoryProvider).updatePassengerOffer(
            rideId: widget.rideId,
            amountMinor: amountMinor,
            operationKey: 'passenger-counter-${widget.rideId}',
          );
      // Refresh the inbox so the new passenger price propagates to every
      // surface (list card, details, review) through the existing pipeline.
      await ref
          .read(offersInboxViewModelProvider(widget.rideId).notifier)
          .refresh();
      if (!mounted) return;
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            'Counter sent — ${formatOfferAmountMinor(amountMinor, 'PKR')}. '
            'The partner can now accept your price or re-counter.',
          ),
        ),
      );
    } catch (err) {
      if (!mounted) return;
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            err is Exception
                ? err.toString().replaceFirst('Exception: ', '')
                : 'Counter-offer failed. Check the amount and try again.',
          ),
        ),
      );
    }
  }

  void _openFullScreenPhoto(String url) {
    Navigator.of(context, rootNavigator: true).push(
      PageRouteBuilder<void>(
        opaque: true,
        barrierColor: Colors.black,
        pageBuilder: (_, __, ___) => Scaffold(
          backgroundColor: Colors.black,
          appBar: AppBar(
            backgroundColor: Colors.black,
            foregroundColor: Colors.white,
            elevation: 0,
          ),
          body: LayoutBuilder(
            builder: (context, constraints) => InteractiveViewer(
              maxScale: 4,
              child: SizedBox(
                width: constraints.maxWidth,
                height: constraints.maxHeight,
                child: AdaptiveImage(
                  url: url,
                  width: constraints.maxWidth,
                  height: constraints.maxHeight,
                  fit: BoxFit.contain,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Rebuild + opportunistic reviews refresh when the inbox data changes.
    final offers = ref.watch(
      offersInboxViewModelProvider(widget.rideId).select((s) => s.offers),
    );
    final ride = ref.watch(
      offersInboxViewModelProvider(widget.rideId).select((s) => s.ride),
    );
    final selectingOfferId = ref.watch(
      offersInboxViewModelProvider(widget.rideId).select((s) => s.selectingOfferId),
    );
    final fingerprint = offers.length * 31 +
        offers.fold<int>(0, (t, o) => t + o.amountMinor + o.status.length);
    if (fingerprint != _lastOfferFingerprint) {
      _lastOfferFingerprint = fingerprint;
      unawaited(_loadReviews(quiet: true));
    }

    RideOffer? offer;
    for (final o in offers) {
      if (o.offerId == widget.offerId) {
        offer = o;
        break;
      }
    }

    if (offer == null) {
      return Scaffold(
        backgroundColor: OraColors.canvas,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          title: Text('Offer Details', style: OraTypography.title(OraColors.textPrimary)),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(OraSpacing.lg),
            child: Text(
              'This offer is no longer available on Ora\'s servers.',
              style: OraTypography.body(OraColors.textSecondary),
              textAlign: TextAlign.center,
            ),
          ),
        ),
      );
    }

    final snap = LogisticsPartnerSnapshot.fromOffer(offer);
    final isCounter = isPartnerCounterOffer(offer);
    final previousMinor = ride?.passengerOfferMinor;
    final showPrevious =
        isCounter && previousMinor != null && previousMinor != offer.amountMinor;
    final isSelecting = selectingOfferId == offer.offerId;

    String pickupTime = '—';
    final pref = cargoPickupTimePreference(ride?.cargo);
    if (pref != null) {
      pickupTime = cargoDeliveryTimeLabel(pref);
    }

    return Scaffold(
      backgroundColor: OraColors.canvas,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: Text(
          'Offer Details',
          style: OraTypography.title(OraColors.textPrimary),
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  OraSpacing.md,
                  0,
                  OraSpacing.md,
                  OraSpacing.md,
                ),
                children: [
                  _VehicleHeroPhoto(
                    url: snap.vehiclePhotoUrl,
                    onExpand: snap.vehiclePhotoUrl == null
                        ? null
                        : () => _openFullScreenPhoto(snap.vehiclePhotoUrl!),
                  ),
                  const SizedBox(height: OraSpacing.md),
                  _PartnerHeader(snap: snap),
                  const SizedBox(height: OraSpacing.sm),
                  _PartnerActions(offer: offer),
                  const SizedBox(height: OraSpacing.md),
                  _VehicleDetailsCard(snap: snap),
                  const SizedBox(height: OraSpacing.md),
                  _OfferInfoCard(
                    offer: offer,
                    isCounter: isCounter,
                    showPrevious: showPrevious,
                    previousMinor: previousMinor,
                    pickupTime: pickupTime,
                  ),
                  const SizedBox(height: OraSpacing.md),
                  _ReviewsSection(
                    reviews: _reviews,
                    error: _reviewsError,
                    onRetry: () => unawaited(_loadReviews()),
                  ),
                ],
              ),
            ),
            _BottomActions(
              isSelecting: isSelecting,
              onCounter: () => _openCounterSheet(offer!, ride),
              onAccept: isSelecting ? null : () => unawaited(_accept()),
            ),
          ],
        ),
      ),
    );
  }
}

class _VehicleHeroPhoto extends StatelessWidget {
  const _VehicleHeroPhoto({required this.url, this.onExpand});

  final String? url;
  final VoidCallback? onExpand;

  @override
  Widget build(BuildContext context) {
    final provider = adaptiveImageProvider(url);
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: Container(
        height: 190,
        width: double.infinity,
        color: OraColors.canvasDeep,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (provider == null)
              Center(
                child: Icon(
                  Icons.local_shipping_outlined,
                  size: 56,
                  color: OraColors.textMuted,
                ),
              )
            else
              AdaptiveImage(
                url: url!,
                fit: BoxFit.cover,
                loadingBuilder: (context, child, progress) {
                  if (progress == null) return child;
                  return const Center(
                    child: CircularProgressIndicator(strokeWidth: 2),
                  );
                },
                errorBuilder: (_, __, ___) => Center(
                  child: Icon(
                    Icons.local_shipping_outlined,
                    size: 56,
                    color: OraColors.textMuted,
                  ),
                ),
              ),
            if (onExpand != null)
              Positioned(
                right: 8,
                bottom: 8,
                child: Material(
                  color: Colors.black45,
                  borderRadius: BorderRadius.circular(8),
                  child: InkWell(
                    onTap: onExpand,
                    borderRadius: BorderRadius.circular(8),
                    child: const Padding(
                      padding: EdgeInsets.all(6),
                      child: Icon(
                        Icons.open_in_full_rounded,
                        size: 16,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _PartnerHeader extends StatelessWidget {
  const _PartnerHeader({required this.snap});

  final LogisticsPartnerSnapshot snap;

  @override
  Widget build(BuildContext context) {
    final provider = adaptiveImageProvider(snap.profilePhotoUrl);
    return Row(
      children: [
        CircleAvatar(
          radius: 24,
          backgroundColor: OraColors.canvasDeep,
          backgroundImage: provider,
          child: provider == null
              ? Icon(Icons.person_outline_rounded, color: OraColors.textMuted)
              : null,
        ),
        const SizedBox(width: OraSpacing.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Flexible(
                    child: Text(
                      snap.displayName ?? 'Logistics Partner',
                      style: OraTypography.title(OraColors.textPrimary),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  if (snap.isVerified) ...[
                    const SizedBox(width: 4),
                    Icon(Icons.verified_rounded, size: 18, color: OraColors.primary),
                  ],
                ],
              ),
              if (snap.isVerified)
                Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: const BoxDecoration(
                        color: OraColors.success,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'Verified logistics partner',
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                  ],
                ),
            ],
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (snap.ratingAverage != null) ...[
              Row(
                children: [
                  Icon(Icons.star_rounded, size: 16, color: OraColors.goldSoft),
                  const SizedBox(width: 2),
                  Text(
                    snap.ratingAverage!.toStringAsFixed(1),
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                ],
              ),
              Text(
                '${snap.ratingCount} reviews',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ] else
              Text('No ratings yet', style: OraTypography.caption(OraColors.textMuted)),
          ],
        ),
      ],
    );
  }
}

/// Call / Chat / View Profile — rendered only where the underlying capability
/// genuinely exists for this offer. The server snapshot does not expose the
/// partner's phone pre-assignment (privacy) and pre-assignment chat is not
/// part of the marketplace protocol, so all three hide gracefully.
class _PartnerActions extends StatelessWidget {
  const _PartnerActions({required this.offer});

  final RideOffer offer;

  @override
  Widget build(BuildContext context) {
    final phone = offer.driverSnapshot?['phoneNumber'];
    final hasPhone = phone is String && phone.trim().isNotEmpty;
    if (!hasPhone) return const SizedBox.shrink();
    return Row(
      children: [
        if (hasPhone)
          Expanded(
            child: OutlinedButton.icon(
              onPressed: () {},
              icon: const Icon(Icons.call_outlined, size: 16),
              label: const Text('Call'),
            ),
          ),
      ],
    );
  }
}

class _VehicleDetailsCard extends StatelessWidget {
  const _VehicleDetailsCard({required this.snap});

  final LogisticsPartnerSnapshot snap;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Vehicle Details', style: OraTypography.bodyEmphasis(OraColors.textPrimary)),
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              Expanded(
                child: _VehicleFactCell(
                  label: 'Vehicle',
                  value: snap.vehicleLabel ?? '—',
                  icon: Icons.local_shipping_outlined,
                ),
              ),
              Expanded(
                child: _VehicleFactCell(
                  label: 'Registration',
                  value: snap.plateNumber ?? '—',
                  icon: Icons.pin_outlined,
                ),
              ),
              Expanded(
                child: _VehicleFactCell(
                  label: 'Year',
                  value: snap.vehicleYear?.toString() ?? '—',
                  icon: Icons.calendar_month_outlined,
                ),
              ),
              Expanded(
                child: _VehicleFactCell(
                  label: 'Capacity',
                  value: snap.vehicleCapacity ?? '—',
                  icon: Icons.scale_outlined,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _VehicleFactCell extends StatelessWidget {
  const _VehicleFactCell({
    required this.label,
    required this.value,
    required this.icon,
  });

  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, size: 18, color: OraColors.textMuted),
        const SizedBox(height: 4),
        Text(
          value,
          style: OraTypography.caption(OraColors.textPrimary),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
        ),
        Text(label, style: OraTypography.caption(OraColors.textMuted)),
      ],
    );
  }
}

class _OfferInfoCard extends StatelessWidget {
  const _OfferInfoCard({
    required this.offer,
    required this.isCounter,
    required this.showPrevious,
    required this.previousMinor,
    required this.pickupTime,
  });

  final RideOffer offer;
  final bool isCounter;
  final bool showPrevious;
  final int? previousMinor;
  final String pickupTime;

  @override
  Widget build(BuildContext context) {
    final prevMinor = previousMinor;
    return Container(
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Offer Information', style: OraTypography.bodyEmphasis(OraColors.textPrimary)),
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isCounter ? 'Partner Offer (Counter)' : 'Partner Offer',
                      style: OraTypography.caption(OraColors.primary),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          formatOfferAmountMinor(offer.amountMinor, offer.currency),
                          style: OraTypography.title(OraColors.textPrimary),
                        ),
                        if (showPrevious && prevMinor != null) ...[
                          const SizedBox(width: 6),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 2),
                            child: Text(
                              formatOfferAmountMinor(prevMinor, offer.currency),
                              style: OraTypography.caption(OraColors.textMuted).copyWith(
                                decoration: TextDecoration.lineThrough,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Icon(Icons.schedule_rounded, size: 14, color: OraColors.textMuted),
                        const SizedBox(width: 4),
                        Text('Pickup Time', style: OraTypography.caption(OraColors.textMuted)),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      pickupTime,
                      style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                      textAlign: TextAlign.end,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ReviewsSection extends StatelessWidget {
  const _ReviewsSection({
    required this.reviews,
    required this.error,
    required this.onRetry,
  });

  final LogisticsReviewsPage? reviews;
  final Object? error;
  final VoidCallback onRetry;

  String _formatDate(String? iso) {
    if (iso == null) return '';
    final parsed = DateTime.tryParse(iso);
    if (parsed == null) return '';
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return '${months[parsed.month - 1]} ${parsed.day}, ${parsed.year}';
  }

  @override
  Widget build(BuildContext context) {
    final count = reviews?.count ?? 0;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Reviews ($count)',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
              ),
              if (count > 2)
                Text('View All', style: OraTypography.caption(OraColors.primary)),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          if (reviews == null && error == null)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(OraSpacing.md),
                child: SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else if (error != null && reviews == null)
            Center(
              child: Column(
                children: [
                  Text(
                    'Could not load reviews.',
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                  TextButton(onPressed: onRetry, child: const Text('Retry')),
                ],
              ),
            )
          else if (reviews!.reviews.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: OraSpacing.sm),
              child: Text(
                'No reviews yet — ratings appear here after completed deliveries.',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            )
          else
            for (final review in reviews!.reviews.take(3)) ...[
              _ReviewTile(review: review, formatDate: _formatDate),
              const SizedBox(height: OraSpacing.sm),
            ],
        ],
      ),
    );
  }
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile({required this.review, required this.formatDate});

  final LogisticsReview review;
  final String Function(String?) formatDate;

  @override
  Widget build(BuildContext context) {
    final name = review.reviewerName ?? 'Customer';
    final initial = name.trim().isNotEmpty ? name.trim()[0].toUpperCase() : 'C';
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: 16,
          backgroundColor: OraColors.primary.withValues(alpha: 0.15),
          child: Text(initial, style: OraTypography.bodyEmphasis(OraColors.primary)),
        ),
        const SizedBox(width: OraSpacing.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(name, style: OraTypography.bodyEmphasis(OraColors.textPrimary)),
                  ),
                  Text(
                    formatDate(review.createdAt),
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                ],
              ),
              Row(
                children: [
                  for (var i = 1; i <= 5; i++)
                    Icon(
                      Icons.star_rounded,
                      size: 14,
                      color: i <= review.stars ? OraColors.gold : OraColors.starEmpty,
                    ),
                ],
              ),
              if (review.comment != null) ...[
                const SizedBox(height: 2),
                Text(review.comment!, style: OraTypography.caption(OraColors.textSecondary)),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _BottomActions extends StatelessWidget {
  const _BottomActions({
    required this.isSelecting,
    required this.onCounter,
    required this.onAccept,
  });

  final bool isSelecting;
  final VoidCallback onCounter;
  final VoidCallback? onAccept;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(
        OraSpacing.md,
        OraSpacing.sm,
        OraSpacing.md,
        OraSpacing.md,
      ),
      decoration: BoxDecoration(
        color: OraColors.surface,
        border: Border(top: BorderSide(color: OraColors.line)),
      ),
      child: Row(
        children: [
          Expanded(
            child: OutlinedButton(
              onPressed: isSelecting ? null : onCounter,
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: OraSpacing.sm),
                side: BorderSide(color: OraColors.primary),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: Text(
                'Counter Offer',
                style: OraTypography.bodyEmphasis(OraColors.primary),
              ),
            ),
          ),
          const SizedBox(width: OraSpacing.sm),
          Expanded(
            child: FilledButton(
              onPressed: onAccept,
              style: FilledButton.styleFrom(
                backgroundColor: OraColors.primary,
                padding: const EdgeInsets.symmetric(vertical: OraSpacing.sm),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: isSelecting
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Accept Offer'),
            ),
          ),
        ],
      ),
    );
  }
}

/// Functional passenger counter-offer sheet — submits through the real
/// POST /v1/rides/:rideId/passenger-offer endpoint. The partner can accept
/// the new price (existing PASSENGER_PRICE_ACCEPTED path) or re-counter.
class _CounterOfferSheet extends StatefulWidget {
  const _CounterOfferSheet({
    required this.rideId,
    required this.partnerAmountMinor,
    required this.currency,
    required this.currentPassengerOfferMinor,
    required this.onSubmitted,
  });

  final String rideId;
  final int partnerAmountMinor;
  final String currency;
  final int? currentPassengerOfferMinor;
  final ValueChanged<int> onSubmitted;

  @override
  State<_CounterOfferSheet> createState() => _CounterOfferSheetState();
}

class _CounterOfferSheetState extends State<_CounterOfferSheet> {
  late final TextEditingController _controller;
  String? _error;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final parsed = int.tryParse(_controller.text.trim());
    if (parsed == null || parsed <= 0) {
      setState(() => _error = 'Enter a valid amount in PKR.');
      return;
    }
    final amountMinor = parsed * 100;
    if (amountMinor == widget.partnerAmountMinor) {
      setState(
        () => _error =
            'That matches the partner\\u2019s ask — accept the offer instead.',
      );
      return;
    }
    widget.onSubmitted(amountMinor);
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        OraSpacing.md,
        OraSpacing.md,
        OraSpacing.md,
        OraSpacing.md + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Counter offer', style: OraTypography.title(OraColors.textPrimary)),
          const SizedBox(height: OraSpacing.xs),
          Text(
            'Partner asks ${formatOfferAmountMinor(widget.partnerAmountMinor, widget.currency)}'
            '${widget.currentPassengerOfferMinor != null ? ' — your current offer ${formatOfferAmountMinor(widget.currentPassengerOfferMinor!, widget.currency)}' : ''}. '
            'Your counter updates the price the partner can accept.',
            style: OraTypography.caption(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.md),
          TextField(
            controller: _controller,
            keyboardType: TextInputType.number,
            autofocus: true,
            decoration: InputDecoration(
              labelText: 'Your price (PKR)',
              errorText: _error,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onChanged: (_) {
              if (_error != null) setState(() => _error = null);
            },
            onSubmitted: (_) => _submit(),
          ),
          const SizedBox(height: OraSpacing.md),
          FilledButton(
            onPressed: _submit,
            style: FilledButton.styleFrom(
              backgroundColor: OraColors.primary,
              padding: const EdgeInsets.symmetric(vertical: OraSpacing.sm),
            ),
            child: const Text('Send counter offer'),
          ),
        ],
      ),
    );
  }
}
