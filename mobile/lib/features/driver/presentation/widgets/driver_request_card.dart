import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/models/ride_category_option.dart';
import '../../../ride/presentation/history/ride_history_display.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_location_label.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_model.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_participant.dart';
import '../location/driver_current_position.dart';
import '../open_ride_display.dart';

/// Compact open-request card for the Jobs → Requests tab.
///
/// Shows: customer identity (name/photo + real rating), pickup →
/// destination, driver→pickup distance, ETA to pickup, total trip
/// distance, the customer's offered fare, and category/service/payment
/// meta. The whole card is tappable and opens the offer sheet.
/// Distance/ETA come from the driver's live GPS fix — hidden when no fix
/// is available rather than invented.
class DriverRequestCard extends ConsumerWidget {
  const DriverRequestCard({
    super.key,
    required this.ride,
    this.offerDisabled = false,
    required this.onTap,
  });

  final OpenRide ride;
  final bool offerDisabled;
  final VoidCallback onTap;

  /// Straight-line distance driver → pickup, or null without a fix.
  static double? _distanceToPickupKm(LatLngPoint? origin, OpenRide ride) {
    if (origin == null) return null;
    return _haversineKm(
      origin.lat,
      origin.lng,
      ride.pickup.lat,
      ride.pickup.lng,
    );
  }

  /// Estimated minutes to reach pickup — straight-line at the same ~25 km/h
  /// urban assumption the backend haversine routing provider uses.
  static int? _etaToPickupMin(double? km) {
    if (km == null || km <= 0) return null;
    return (km / 25 * 60).ceil();
  }

  static double _haversineKm(
    double lat1,
    double lng1,
    double lat2,
    double lng2,
  ) {
    const earthKm = 6371.0;
    final dLat = _degToRad(lat2 - lat1);
    final dLng = _degToRad(lng2 - lng1);
    final a =
        math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(_degToRad(lat1)) *
            math.cos(_degToRad(lat2)) *
            math.sin(dLng / 2) *
            math.sin(dLng / 2);
    return earthKm * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
  }

  static double _degToRad(double deg) => deg * math.pi / 180.0;

  static String _kmLabel(double km) =>
      km == km.roundToDouble()
          ? '${km.toStringAsFixed(0)} km'
          : '${km.toStringAsFixed(1)} km';

  /// Sub-kilometre distances read better in metres — "0.0 km away" looks
  /// broken on dense-city pickups.
  static String _awayLabel(double km) {
    if (km < 1) {
      final meters = (km * 1000).round();
      return meters < 100 ? '<100 m away' : '$meters m away';
    }
    return '${_kmLabel(km)} away';
  }

  static String _categoryLabel(String raw) {
    final option = anyCategoryById(raw);
    if (option != null) return option.name;
    final t = raw.trim();
    if (t.isEmpty) return '';
    return '${t[0].toUpperCase()}${t.substring(1)}';
  }

  static String _paymentLabel(String raw) {
    final t = raw.trim();
    if (t.isEmpty) return '';
    return switch (t.toUpperCase()) {
      'CASH' => 'Cash',
      'CARD' => 'Card',
      'WALLET' => 'Wallet',
      _ => t[0].toUpperCase() + t.substring(1).toLowerCase(),
    };
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final positionAsync = ref.watch(driverCurrentPositionProvider);
    final origin = positionAsync.valueOrNull;
    final awayKm = _distanceToPickupKm(origin, ride);
    final etaMin = _etaToPickupMin(awayKm);
    final tripKm = ride.distanceKm;

    // Intrinsic-width chips in a Wrap — DriverStatPill is Expanded-based
    // and would squash/ellipsize labels when three share one Row.
    final chips = <Widget>[
      if (awayKm != null)
        _StatChip(
          icon: Icons.near_me_rounded,
          label: _awayLabel(awayKm),
        ),
      if (etaMin != null)
        _StatChip(
          icon: Icons.schedule_rounded,
          label: '≈$etaMin min to pickup',
        ),
      if (tripKm != null)
        _StatChip(
          icon: Icons.route_rounded,
          label: 'Trip ${_kmLabel(tripKm)}',
        ),
    ];

    final pickupLabel = rideCardLocationLabel(ride.pickup);
    final destinationLabel = rideCardLocationLabel(ride.destination);
    final fareLabel = formatOpenRideFareMinor(ride.passengerOfferMinor);
    final metaParts = <String>[
      _categoryLabel(ride.category),
      historyServiceTypeLabel(ride.serviceType),
      _paymentLabel(ride.paymentMethod),
    ].where((s) => s.isNotEmpty).toList();

    return Material(
      color: OraColors.surfaceElevated,
      borderRadius: BorderRadius.circular(OraRadius.lg),
      child: InkWell(
        onTap: offerDisabled ? null : onTap,
        borderRadius: BorderRadius.circular(OraRadius.lg),
        child: Container(
          padding: const EdgeInsets.all(OraSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(OraRadius.lg),
            border: Border.all(color: OraColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              RideCardParticipantRow(
                compact: true,
                participant: RideCardParticipant(
                  roleLabel: ride.serviceType == 'move'
                      ? 'Customer'
                      : 'Rider',
                  displayName: ride.passengerDisplayName,
                  photoUrl: ride.passengerPhotoUrl,
                  rating: ride.passengerRatingAverage,
                ),
              ),
              const SizedBox(height: OraSpacing.sm),
              _RouteLine(
                icon: Icons.trip_origin_rounded,
                iconColor: OraColors.successForeground,
                label: pickupLabel,
              ),
              Padding(
                padding: const EdgeInsets.only(left: 9),
                child: _RouteLine(
                  icon: Icons.location_on_rounded,
                  iconColor: OraColors.dangerForeground,
                  label: destinationLabel,
                ),
              ),
              if (chips.isNotEmpty) ...[
                const SizedBox(height: OraSpacing.sm),
                Wrap(
                  spacing: OraSpacing.xs,
                  runSpacing: OraSpacing.xs,
                  children: chips,
                ),
              ],
              const SizedBox(height: OraSpacing.sm),
              Text(
                fareLabel,
                style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              if (metaParts.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  metaParts.join(' · '),
                  style: OraTypography.caption(OraColors.textMuted),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Intrinsic-width stat chip — sizes to its label so long values like
/// "≈12 min to pickup" always render complete (unlike DriverStatPill,
/// which is Expanded-based and ellipsizes inside a shared Row).
class _StatChip extends StatelessWidget {
  const _StatChip({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        vertical: 6,
        horizontal: OraSpacing.sm,
      ),
      decoration: BoxDecoration(
        color: OraColors.surface,
        borderRadius: BorderRadius.circular(OraRadius.md),
        border: Border.all(color: OraColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: OraColors.textSecondary),
          const SizedBox(width: 5),
          Text(
            label,
            style: OraTypography.caption(OraColors.textPrimary).copyWith(
              fontWeight: FontWeight.w700,
              fontSize: 11.5,
            ),
          ),
        ],
      ),
    );
  }
}

class _RouteLine extends StatelessWidget {
  const _RouteLine({
    required this.icon,
    required this.iconColor,
    required this.label,
  });

  final IconData icon;
  final Color iconColor;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 14, color: iconColor),
        const SizedBox(width: OraSpacing.xs),
        Expanded(
          child: Text(
            label,
            style: OraTypography.caption(OraColors.textSecondary),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}
