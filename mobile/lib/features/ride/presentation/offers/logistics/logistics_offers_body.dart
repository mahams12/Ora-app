import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/widgets.dart';
import '../../../../../core/media/adaptive_image.dart';
import '../../../domain/entities/ride.dart';
import '../../../domain/models/cargo_draft.dart';
import '../../../domain/models/ride_category_option.dart';
import '../../view_models/offers_inbox_view_model.dart';
import '../offer_display.dart';
import 'logistics_offer_details_view.dart';
import 'logistics_offer_snapshot.dart';

/// Logistics Offers — passenger marketplace list for Ora Move requests.
/// Completely separate presentation from the generic Rides/Courier offers UI:
/// no cargo photos, no cargo manifest, no ride-request cover cards — each card
/// is built around the partner's real registered vehicle.
class LogisticsOffersBody extends ConsumerWidget {
  const LogisticsOffersBody({
    required this.rideId,
    required this.padding,
    required this.onSelect,
    required this.onRefresh,
    super.key,
  });

  final String rideId;
  final double padding;
  final ValueChanged<String> onSelect;
  final Future<void> Function() onRefresh;

  Future<void> _confirmCancel(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: OraColors.surfaceElevated,
          title: Text(
            'Cancel request?',
            style: OraTypography.title(OraColors.textPrimary),
          ),
          content: Text(
            'This asks Ora\'s servers to cancel the logistics request. The '
            'state will update only after the server confirms.',
            style: OraTypography.body(OraColors.textSecondary),
          ),
          actions: [
            OraButton(
              label: 'Keep request',
              expand: false,
              variant: OraButtonVariant.ghost,
              onPressed: () => Navigator.of(context).pop(false),
            ),
            OraButton(
              label: 'Cancel request',
              expand: false,
              variant: OraButtonVariant.danger,
              onPressed: () => Navigator.of(context).pop(true),
            ),
          ],
        );
      },
    );
    if (confirmed == true) {
      await ref.read(offersInboxViewModelProvider(rideId).notifier).cancel();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final phase = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.phase),
    );
    final offers = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.offers),
    );
    final selectingOfferId = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.selectingOfferId),
    );
    final isPolling = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.isPolling),
    );
    final errorMessage = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.errorMessage),
    );
    final infoMessage = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.infoMessage),
    );
    final ride = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.ride),
    );
    final canCancel = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.canCancel),
    );
    final isCancelling = ref.watch(
      offersInboxViewModelProvider(rideId).select((s) => s.isCancelling),
    );

    final pendingCount = offers.where(isOfferSelectable).length;

    return RefreshIndicator(
      color: OraColors.primary,
      onRefresh: onRefresh,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        slivers: [
          SliverPadding(
            padding: EdgeInsets.fromLTRB(
              padding,
              OraSpacing.sm,
              padding,
              OraSpacing.xxl,
            ),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                _LogisticsRequestSummaryCard(ride: ride),
                if (errorMessage != null) ...[
                  const SizedBox(height: OraSpacing.sm),
                  Text(
                    errorMessage,
                    style: OraTypography.caption(OraColors.dangerForeground),
                  ),
                ],
                if (infoMessage != null) ...[
                  const SizedBox(height: OraSpacing.sm),
                  Text(
                    infoMessage,
                    style: OraTypography.caption(OraColors.goldSoft),
                  ),
                ],
                const SizedBox(height: OraSpacing.lg),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Partner Offers ($pendingCount)',
                        style: OraTypography.title(OraColors.textPrimary),
                      ),
                    ),
                    Icon(
                      Icons.tune_rounded,
                      size: 20,
                      color: OraColors.textMuted,
                    ),
                  ],
                ),
                const SizedBox(height: OraSpacing.sm),
                if (offers.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: OraSpacing.xl),
                    child: OraEmptyState(
                      icon: Icons.hourglass_top_rounded,
                      title: 'Waiting for offers',
                      message:
                          'Your request is live on Ora. New offers will appear '
                          'here when logistics partners respond.',
                    ),
                  )
                else
                  for (final offer in offers) ...[
                    LogisticsOfferCard(
                      key: ValueKey(offer.offerId),
                      offer: offer,
                      ride: ride,
                      isSelecting: selectingOfferId == offer.offerId,
                      enabled: phase != OffersInboxPhase.selecting,
                      onTap: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => LogisticsOfferDetailsView(
                              rideId: rideId,
                              offerId: offer.offerId,
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: OraSpacing.sm),
                  ],
                if (isPolling)
                  Padding(
                    padding: const EdgeInsets.only(top: OraSpacing.md),
                    child: Text(
                      'Checking for updates…',
                      textAlign: TextAlign.center,
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                  ),
                if (canCancel || isCancelling) ...[
                  const SizedBox(height: OraSpacing.xl),
                  _CancelRequestButton(
                    isCancelling: isCancelling,
                    onPressed: canCancel
                        ? () => _confirmCancel(context, ref)
                        : null,
                  ),
                ],
              ]),
            ),
          ),
        ],
      ),
    );
  }
}

class _CancelRequestButton extends StatelessWidget {
  const _CancelRequestButton({required this.isCancelling, this.onPressed});

  final bool isCancelling;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: TextButton(
        onPressed: onPressed,
        style: TextButton.styleFrom(
          backgroundColor: OraColors.dangerForeground.withValues(alpha: 0.08),
          padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
        child: Text(
          isCancelling ? 'Cancelling…' : 'Cancel Request',
          style: OraTypography.bodyEmphasis(OraColors.dangerForeground),
        ),
      ),
    );
  }
}

/// "Your Request" summary — route + vehicle class + cargo type/count +
/// pickup time. Never shows cargo photos or the cargo manifest.
class _LogisticsRequestSummaryCard extends StatelessWidget {
  const _LogisticsRequestSummaryCard({required this.ride});

  final Ride? ride;

  String? get _cargoSummary {
    final cargo = ride?.cargo;
    if (cargo == null) return null;
    final type = cargo['cargoType'];
    final count = cargo['packageCount'];
    final typeLabel = type is String && type.isNotEmpty
        ? cargoTypeLabel(type)
        : null;
    if (typeLabel == null) return null;
    if (count is num && count > 0) {
      return '$typeLabel (${count.toInt()} pcs)';
    }
    return typeLabel;
  }

  String? get _pickupTimeLabel {
    final cargo = ride?.cargo;
    if (cargo == null) return null;
    final pref = cargoPickupTimePreference(cargo);
    if (pref is String && pref.isNotEmpty) {
      return 'Pickup: ${cargoDeliveryTimeLabel(pref)}';
    }
    return null;
  }

  String get _vehicleClassLabel {
    final category = ride?.category ?? '';
    final named = moveCategoryById(category)?.name ??
        anyCategoryById(category)?.name;
    if (named != null) return named;
    if (category.isEmpty) return '—';
    final cleaned =
        category.replaceFirst('move_', '').replaceAll('_', ' ');
    return cleaned[0].toUpperCase() + cleaned.substring(1);
  }

  @override
  Widget build(BuildContext context) {
    final current = ride;
    final state = current?.state.toUpperCase() ?? '';
    final waiting = state == 'SEARCHING';
    final statusLabel = waiting
        ? 'Waiting for offers'
        : state == 'OFFERS_AVAILABLE'
        ? 'Offers available'
        : (current?.state ?? '…');

    return OraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.inventory_2_outlined,
                size: 20,
                color: OraColors.primary,
              ),
              const SizedBox(width: OraSpacing.xs),
              Expanded(
                child: Text(
                  'Your Request',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: OraSpacing.sm,
                  vertical: OraSpacing.xxs,
                ),
                decoration: BoxDecoration(
                  color: OraColors.primary.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(
                        color: waiting ? OraColors.goldSoft : OraColors.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      statusLabel,
                      style: OraTypography.caption(OraColors.primary),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              Icon(Icons.location_on, size: 16, color: OraColors.primary),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  current?.pickup.address ?? 'Pickup',
                  style: OraTypography.caption(OraColors.textPrimary),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6),
                child: Icon(
                  Icons.more_horiz_rounded,
                  size: 14,
                  color: OraColors.textMuted,
                ),
              ),
              Icon(Icons.location_on_outlined, size: 16, color: OraColors.primary),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  current?.destination.address ?? 'Destination',
                  style: OraTypography.caption(OraColors.textPrimary),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          Wrap(
            spacing: OraSpacing.md,
            runSpacing: OraSpacing.xxs,
            children: [
              _MetaChip(icon: Icons.local_shipping_outlined, label: _vehicleClassLabel),
              if (_cargoSummary != null)
                _MetaChip(icon: Icons.inventory_2_outlined, label: _cargoSummary!),
              if (_pickupTimeLabel != null)
                _MetaChip(icon: Icons.schedule_rounded, label: _pickupTimeLabel!),
            ],
          ),
        ],
      ),
    );
  }
}

class _MetaChip extends StatelessWidget {
  const _MetaChip({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: OraColors.textMuted),
        const SizedBox(width: 4),
        Text(label, style: OraTypography.caption(OraColors.textMuted)),
      ],
    );
  }
}

/// One partner offer card — vehicle photo prominent, partner identity,
/// rating, vehicle facts and amount with counter-offer treatment.
class LogisticsOfferCard extends StatelessWidget {
  const LogisticsOfferCard({
    required this.offer,
    required this.ride,
    required this.onTap,
    super.key,
    this.isSelecting = false,
    this.enabled = true,
  });

  final RideOffer offer;
  final Ride? ride;
  final VoidCallback onTap;
  final bool isSelecting;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final snap = LogisticsPartnerSnapshot.fromOffer(offer);
    final isCounter = isPartnerCounterOffer(offer);
    final amountText = formatOfferAmountMinor(offer.amountMinor, offer.currency);
    final previousMinor = ride?.passengerOfferMinor;
    final showPrevious =
        isCounter && previousMinor != null && previousMinor != offer.amountMinor;

    return Opacity(
      opacity: enabled ? 1 : 0.6,
      child: Material(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(OraSpacing.sm),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _VehiclePhotoThumb(url: snap.vehiclePhotoUrl),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          _ProfileAvatar(url: snap.profilePhotoUrl, size: 28),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              snap.displayName ?? 'Logistics Partner',
                              style: OraTypography.bodyEmphasis(
                                OraColors.textPrimary,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          if (snap.isVerified) ...[
                            const SizedBox(width: 4),
                            Icon(
                              Icons.verified_rounded,
                              size: 16,
                              color: OraColors.primary,
                            ),
                          ],
                        ],
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: OraColors.goldSoft,
                          ),
                          const SizedBox(width: 2),
                          Flexible(
                            child: Text(
                              snap.ratingAverage != null
                                  ? '${snap.ratingAverage!.toStringAsFixed(1)} (${snap.ratingCount} reviews)'
                                  : 'No ratings yet',
                              style: OraTypography.caption(OraColors.textMuted),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      if (snap.vehicleLabel != null) ...[
                        const SizedBox(height: OraSpacing.xxs),
                        Text(
                          snap.vehicleLabel!,
                          style: OraTypography.bodyEmphasis(
                            OraColors.textPrimary,
                          ),
                        ),
                      ],
                      const SizedBox(height: OraSpacing.xxs),
                      Wrap(
                        spacing: OraSpacing.sm,
                        runSpacing: 2,
                        children: [
                          if (snap.plateNumber != null)
                            _VehicleFact(
                              icon: Icons.pin_outlined,
                              label: snap.plateNumber!,
                            ),
                          if (snap.vehicleYear != null)
                            _VehicleFact(
                              icon: Icons.calendar_month_outlined,
                              label: '${snap.vehicleYear}',
                            ),
                          if (snap.vehicleCapacity != null)
                            _VehicleFact(
                              icon: Icons.scale_outlined,
                              label: snap.vehicleCapacity!,
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: OraSpacing.xs),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      amountText,
                      style: OraTypography.title(OraColors.textPrimary),
                    ),
                    if (showPrevious) ...[
                      const SizedBox(height: 2),
                      Text(
                        formatOfferAmountMinor(previousMinor, offer.currency),
                        style: OraTypography.caption(OraColors.textMuted).copyWith(
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: OraColors.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          'Counter Offer',
                          style: OraTypography.caption(OraColors.primary),
                        ),
                      ),
                    ],
                    const SizedBox(height: OraSpacing.xs),
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 20,
                      color: OraColors.textMuted,
                    ),
                    if (isSelecting)
                      const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _VehicleFact extends StatelessWidget {
  const _VehicleFact({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12, color: OraColors.textMuted),
        const SizedBox(width: 3),
        Text(label, style: OraTypography.caption(OraColors.textMuted)),
      ],
    );
  }
}

class _VehiclePhotoThumb extends StatelessWidget {
  const _VehiclePhotoThumb({required this.url});

  final String? url;

  @override
  Widget build(BuildContext context) {
    const size = 96.0;
    final provider = adaptiveImageProvider(url);
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: size,
        height: size + 12,
        color: OraColors.canvasDeep,
        child: provider == null
            ? Icon(
                Icons.local_shipping_outlined,
                size: 32,
                color: OraColors.textMuted,
              )
            : AdaptiveImage(
                url: url!,
                width: size,
                height: size + 12,
                fit: BoxFit.cover,
                loadingBuilder: (context, child, progress) {
                  if (progress == null) return child;
                  return const Center(
                    child: SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  );
                },
                errorBuilder: (_, __, ___) => Icon(
                  Icons.local_shipping_outlined,
                  size: 32,
                  color: OraColors.textMuted,
                ),
              ),
      ),
    );
  }
}

class _ProfileAvatar extends StatelessWidget {
  const _ProfileAvatar({required this.url, required this.size});

  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    final provider = adaptiveImageProvider(url);
    return CircleAvatar(
      radius: size / 2,
      backgroundColor: OraColors.canvasDeep,
      backgroundImage: provider,
      child: provider == null
          ? Icon(Icons.person_outline_rounded, size: size * 0.6, color: OraColors.textMuted)
          : null,
    );
  }
}
