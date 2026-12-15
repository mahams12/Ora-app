import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_model.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_participant.dart';
import '../location/driver_current_position.dart';
import 'driver_ui_kit.dart';

/// Compact open-request card for the Jobs → Requests tab.
///
/// Shows only: customer identity (name/photo), real rating aggregate,
/// driver→pickup distance, total trip distance, ETA to pickup, and a
/// single Send Offer action. Distance/ETA come from the driver's live GPS
/// fix — hidden when no fix is available rather than invented.
class DriverRequestCard extends ConsumerWidget {
  const DriverRequestCard({
    super.key,
    required this.ride,
    this.offering = false,
    this.offerDisabled = false,
    required this.onSendOffer,
    this.onTap,
  });

  final OpenRide ride;
  final bool offering;
  final bool offerDisabled;
  final VoidCallback onSendOffer;
  final VoidCallback? onTap;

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

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final positionAsync = ref.watch(driverCurrentPositionProvider);
    final origin = positionAsync.valueOrNull;
    final awayKm = _distanceToPickupKm(origin, ride);
    final etaMin = _etaToPickupMin(awayKm);
    final tripKm = ride.distanceKm;

    final pills = <Widget>[
      if (awayKm != null)
        DriverStatPill(
          icon: Icons.near_me_rounded,
          label: '${_kmLabel(awayKm)} away',
        ),
      if (etaMin != null)
        DriverStatPill(
          icon: Icons.schedule_rounded,
          label: '≈$etaMin min to pickup',
        ),
      if (tripKm != null)
        DriverStatPill(
          icon: Icons.route_rounded,
          label: 'Trip ${_kmLabel(tripKm)}',
        ),
    ];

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
              if (pills.isNotEmpty) ...[
                const SizedBox(height: OraSpacing.sm),
                // DriverStatPill is Expanded-based — must sit in a Row.
                Row(
                  children: [
                    for (var i = 0; i < pills.length; i++) ...[
                      if (i > 0) const SizedBox(width: OraSpacing.xs),
                      pills[i],
                    ],
                  ],
                ),
              ],
              const SizedBox(height: OraSpacing.md),
              DriverActionButton(
                label: offering ? 'Sending…' : 'Send Offer',
                isLoading: offering,
                onPressed: offerDisabled ? null : onSendOffer,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
