import 'package:flutter/material.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_elevation.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/ora_floaty.dart';
import '../../../../core/constants/app_constants.dart';

class RideServiceTiles extends StatelessWidget {
  const RideServiceTiles({
    required this.onCityRides,
    required this.onIntercity,
    required this.onCourier,
    required this.onBuyDeliver,
    this.courierStatusLabel,
    super.key,
  });

  final VoidCallback onCityRides;
  final VoidCallback onIntercity;
  final VoidCallback onCourier;
  final VoidCallback onBuyDeliver;
  final String? courierStatusLabel;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: RideServiceTile(
                title: 'City rides',
                subtitle: 'Zip to Premium',
                imageAsset: AppConstants.serviceCityRidesAsset,
                icon: Icons.directions_car_filled_rounded,
                badgeColor: OraColors.primary,
                onTap: onCityRides,
              ),
            ),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: RideServiceTile(
                title: 'Intercity',
                subtitle: 'City to city',
                imageAsset: AppConstants.serviceIntercityAsset,
                icon: Icons.alt_route_rounded,
                badgeColor: OraColors.info,
                onTap: onIntercity,
              ),
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        // Logistics ("Move") intentionally removed from the rides page —
        // it stays reachable from the bottom-bar Logistics module.
        Row(
          children: [
            Expanded(
              child: RideServiceTile(
                title: 'Courier',
                subtitle: 'Send anything same day',
                imageAsset: AppConstants.serviceCourierAsset,
                icon: Icons.inventory_2_outlined,
                badgeColor: OraColors.accentPurple,
                statusLabel: courierStatusLabel,
                onTap: onCourier,
              ),
            ),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: RideServiceTile(
                title: 'Buy & Deliver',
                subtitle: 'We shop, you relax',
                imageAsset: 'assets/marketplace/logistics/bikes.webp',
                icon: Icons.shopping_bag_outlined,
                badgeColor: OraColors.info,
                onTap: onBuyDeliver,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class RideServiceTile extends StatelessWidget {
  const RideServiceTile({
    required this.title,
    required this.subtitle,
    required this.imageAsset,
    required this.icon,
    required this.badgeColor,
    required this.onTap,
    this.statusLabel,
    this.imageWidthFactor = 0.55,
    this.imageHeightFactor = 0.72,
    this.imageAlignment = Alignment.centerRight,
    this.textRightInset = 10,
    this.height = 112,
    super.key,
  });

  final String title;
  final String subtitle;
  final String imageAsset;
  final IconData icon;
  final Color badgeColor;
  final VoidCallback onTap;
  final String? statusLabel;

  /// Fraction of tile width reserved for the floating image (right side).
  final double imageWidthFactor;

  /// Fraction of tile height for the floating image.
  final double imageHeightFactor;

  /// Where the image zone anchors inside the tile — raise it toward the
  /// top on tall tiles so it can't drift onto the bottom text.
  final Alignment imageAlignment;

  /// Right padding for the bottom text — reserve at least the image zone
  /// (tileWidth × imageWidthFactor) so the floating art never lands on it.
  final double textRightInset;

  /// Tile height in logical pixels.
  final double height;

  @override
  Widget build(BuildContext context) {
    final label = statusLabel == null ? title : '$title, $statusLabel';

    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          excludeFromSemantics: true,
          onTap: onTap,
          borderRadius: BorderRadius.circular(OraRadius.card),
          child: OraFloaty(
            child: OraTapScale(
              child: SizedBox(
                height: height,
                child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(OraRadius.card),
                color: OraColors.navyElevated,
                boxShadow: OraElevation.cardShadow,
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(OraRadius.card),
                child: Stack(
                  fit: StackFit.expand,
                  clipBehavior: Clip.hardEdge,
                  children: [
                    const Positioned.fill(
                      child: ColoredBox(color: OraColors.surfaceElevated),
                    ),
                    Align(
                      alignment: imageAlignment,
                      child: FractionallySizedBox(
                        widthFactor: imageWidthFactor,
                        heightFactor: imageHeightFactor,
                        child: Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: OraFloaty(
                            child: Image.asset(
                              imageAsset,
                              fit: BoxFit.contain,
                              filterQuality: FilterQuality.medium,
                            ),
                          ),
                        ),
                      ),
                    ),
                    Positioned(
                      top: 10,
                      left: 10,
                      child: Container(
                        width: 30,
                        height: 30,
                        decoration: BoxDecoration(
                          color: OraColors.photoChip,
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Icon(icon, size: 15, color: badgeColor),
                      ),
                    ),
                    if (statusLabel != null)
                      Positioned(
                        top: 10,
                        right: 8,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: OraColors.photoChip,
                            borderRadius: BorderRadius.circular(OraRadius.pill),
                          ),
                          child: Text(
                            statusLabel!,
                            maxLines: 1,
                            style: OraTypography.caption(
                              OraColors.textPrimary,
                            ).copyWith(fontSize: 9, height: 1),
                          ),
                        ),
                      ),
                    Positioned(
                      left: 12,
                      right: textRightInset,
                      bottom: 9,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.bodyEmphasis(
                              OraColors.textPrimary,
                            ).copyWith(fontSize: 14, height: 1.1),
                          ),
                          Text(
                            subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.caption(
                              OraColors.textMuted,
                            ).copyWith(fontSize: 10.5, height: 1.15),
                          ),
                        ],
                      ),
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
