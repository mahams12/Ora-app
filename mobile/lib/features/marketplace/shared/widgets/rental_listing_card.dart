import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_elevation.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';

class RentalListingCardModel {
  const RentalListingCardModel({
    required this.title,
    this.location,
    this.imageAsset,
    this.imagePath,
    this.image,
    this.rating,
    this.reviewCount,
    this.priceLabel,
    this.availability,
    this.isVerified,
    this.amenities = const [],
    this.tag,
  });

  final String title;
  final String? location;
  final String? imageAsset;

  /// Local file path for vendor-posted photos — takes precedence over
  /// [imageAsset] since real listings ship device files, not assets.
  final String? imagePath;

  /// Decoded provider (e.g. `MemoryImage` from a listing data-URL) —
  /// takes precedence over both path and asset when set.
  final ImageProvider? image;
  final double? rating;
  final int? reviewCount;
  final String? priceLabel;
  final String? availability;
  final bool? isVerified;
  final List<String> amenities;
  final String? tag;
}

class RentalListingCard extends StatelessWidget {
  const RentalListingCard({
    required this.model,
    super.key,
    this.onTap,
    this.onBookmark,
    this.width = 300,
    this.height = 220,
    this.horizontal = false,
    this.isSample = false,
  });

  final RentalListingCardModel model;
  final VoidCallback? onTap;
  final VoidCallback? onBookmark;
  final double width;
  final double height;
  final bool horizontal;
  final bool isSample;

  @override
  Widget build(BuildContext context) {
    final hasRating =
        model.rating != null &&
        model.reviewCount != null &&
        model.reviewCount! > 0;
    final hasInformation =
        hasRating ||
        model.location != null ||
        model.priceLabel != null ||
        model.availability != null;
    final semanticsLabel = [
      model.title,
      if (model.location != null) model.location!,
      if (hasRating)
        '${model.rating!.toStringAsFixed(1)}, ${model.reviewCount} reviews',
      if (model.priceLabel != null) model.priceLabel!,
      if (model.availability != null) model.availability!,
      if (model.isVerified != null)
        model.isVerified! ? 'Verified host' : 'Not verified',
    ].join(', ');
    final radius = BorderRadius.circular(OraRadius.card);
    if (horizontal) {
      return Semantics(
        button: onTap != null,
        label: semanticsLabel,
        onTap: onTap,
        child: SizedBox(
          width: width,
          height: height,
          child: _HorizontalRentalListingCard(
            model: model,
            isSample: isSample,
            onTap: onTap,
            onBookmark: onBookmark,
          ),
        ),
      );
    }
    return Semantics(
      button: onTap != null,
      label: semanticsLabel,
      onTap: onTap,
      child: SizedBox(
        width: width,
        height: height,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: OraColors.navyElevated,
            borderRadius: radius,
            border: Border.fromBorderSide(OraElevation.cardBorder),
            boxShadow: OraElevation.cardShadow,
          ),
          child: ClipRRect(
            borderRadius: radius,
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                excludeFromSemantics: true,
                onTap: onTap == null
                    ? null
                    : () {
                        HapticFeedback.selectionClick();
                        onTap!();
                      },
                child: Stack(
                  fit: StackFit.expand,
                  clipBehavior: Clip.hardEdge,
                  children: [
                    const Positioned.fill(
                      child: ColoredBox(color: OraColors.surfaceElevated),
                    ),
                    // The picture stops above the text zone — title,
                    // location and metrics sit on the card surface and
                    // can never overlap it.
                    Positioned.fill(
                      bottom: 72,
                      child: _cardImage(),
                    ),
                    Positioned(
                      top: 10,
                      left: 10,
                      child: isSample
                          ? const _SampleBadge()
                          : Container(
                              width: 30,
                              height: 30,
                              decoration: BoxDecoration(
                                color: OraColors.photoChip,
                                borderRadius: BorderRadius.circular(9),
                              ),
                              child: const Icon(
                                Icons.home_work_outlined,
                                size: 16,
                                color: OraColors.gold,
                              ),
                            ),
                    ),
                    if (isSample && onBookmark != null)
                      Positioned(
                        top: 4,
                        right: 4,
                        child: IconButton(
                          tooltip: 'Save sample listing',
                          onPressed: onBookmark,
                          style: IconButton.styleFrom(
                            backgroundColor: OraColors.photoChip,
                            foregroundColor: OraColors.textPrimary,
                          ),
                          icon: const Icon(Icons.favorite_border_rounded),
                        ),
                      ),
                    if (model.isVerified != null)
                      Positioned(
                        top: 10,
                        right: 8,
                        child: _VerifiedBadge(isVerified: model.isVerified!),
                      ),
                    Positioned(
                      left: 12,
                      right: 12,
                      bottom: 10,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            model.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.bodyEmphasis(
                              OraColors.textPrimary,
                            ),
                          ),
                          if (model.location != null)
                            Text(
                              model.location!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: OraTypography.caption(
                                OraColors.textSecondary,
                              ),
                            ),
                          if (hasInformation)
                            Padding(
                              padding: const EdgeInsets.only(top: 2),
                              child: Wrap(
                                spacing: 8,
                                runSpacing: 2,
                                children: [
                                  if (hasRating)
                                    _CardMetric(
                                      text:
                                          '${model.rating!.toStringAsFixed(1)}'
                                          ' · ${model.reviewCount} reviews',
                                    ),
                                  if (model.priceLabel != null)
                                    _CardMetric(
                                      text: model.priceLabel!,
                                      color: OraColors.primary,
                                      bold: true,
                                    ),
                                  if (model.availability != null)
                                    _CardMetric(text: model.availability!),
                                ],
                              ),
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
    );
  }

  Widget _cardImage() {
    if (model.image != null) {
      return Image(
        image: model.image!,
        fit: BoxFit.cover,
        filterQuality: FilterQuality.medium,
        errorBuilder: (context, error, stackTrace) => const _CardImageEmpty(),
      );
    }
    if (model.imagePath != null) {
      return Image.file(
        File(model.imagePath!),
        cacheWidth: 900,
        fit: BoxFit.cover,
        filterQuality: FilterQuality.medium,
        errorBuilder: (context, error, stackTrace) => const _CardImageEmpty(),
      );
    }
    if (model.imageAsset != null) {
      return Image.asset(
        model.imageAsset!,
        cacheWidth: 900,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        errorBuilder: (context, error, stackTrace) => const _CardImageEmpty(),
      );
    }
    return const _CardImageEmpty();
  }
}

class _HorizontalRentalListingCard extends StatelessWidget {
  const _HorizontalRentalListingCard({
    required this.model,
    required this.isSample,
    required this.onTap,
    required this.onBookmark,
  });

  final RentalListingCardModel model;
  final bool isSample;
  final VoidCallback? onTap;
  final VoidCallback? onBookmark;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(OraRadius.card);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: OraColors.navyElevated,
        borderRadius: radius,
        border: Border.fromBorderSide(OraElevation.cardBorder),
        boxShadow: OraElevation.cardShadow,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            child: Row(
              children: [
                SizedBox(
                  width: 118,
                  height: double.infinity,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      const Positioned.fill(
                        child: ColoredBox(color: OraColors.primaryMuted),
                      ),
                      if (model.image != null)
                        Image(
                          image: model.image!,
                          fit: BoxFit.cover,
                          filterQuality: FilterQuality.medium,
                          errorBuilder: (context, error, stackTrace) =>
                              const ColoredBox(color: OraColors.surfaceStrong),
                        )
                      else if (model.imagePath != null)
                        Image.file(
                          File(model.imagePath!),
                          fit: BoxFit.cover,
                          filterQuality: FilterQuality.medium,
                          errorBuilder: (context, error, stackTrace) =>
                              const ColoredBox(color: OraColors.surfaceStrong),
                        )
                      else if (model.imageAsset != null)
                        Image.asset(
                          model.imageAsset!,
                          fit: BoxFit.contain,
                          filterQuality: FilterQuality.medium,
                        )
                      else
                        const ColoredBox(color: OraColors.surfaceStrong),
                      if (isSample)
                        const Positioned(
                          top: 7,
                          left: 6,
                          child: _SampleBadge(),
                        ),
                      if (model.rating != null)
                        Positioned(
                          left: 6,
                          bottom: 7,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: OraColors.ink.withValues(alpha: 0.85),
                              borderRadius: BorderRadius.circular(
                                OraRadius.pill,
                              ),
                            ),
                            child: Text(
                              '★ ${model.rating!.toStringAsFixed(1)}',
                              style: OraTypography.caption(OraColors.gold400),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(
                      OraSpacing.sm,
                      OraSpacing.xs,
                      OraSpacing.xs,
                      OraSpacing.xs,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                model.tag ?? 'Lahore',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: OraTypography.caption(
                                  OraColors.tealBright,
                                ).copyWith(fontWeight: FontWeight.w700),
                              ),
                            ),
                            if (onBookmark != null)
                              IconButton(
                                tooltip: 'Save sample listing',
                                onPressed: onBookmark,
                                padding: EdgeInsets.zero,
                                constraints: const BoxConstraints.tightFor(
                                  width: 44,
                                  height: 44,
                                ),
                                icon: const Icon(
                                  Icons.favorite_border_rounded,
                                  color: OraColors.textMuted,
                                  size: 20,
                                ),
                              ),
                          ],
                        ),
                        Text(
                          model.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: OraTypography.bodyEmphasis(
                            OraColors.textPrimary,
                          ),
                        ),
                        if (model.location != null)
                          Text(
                            model.location!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.caption(OraColors.textMuted),
                          ),
                        const SizedBox(height: OraSpacing.xxs),
                        if (model.amenities.isNotEmpty)
                          Text(
                            model.amenities.take(2).join(' · '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.caption(
                              OraColors.textSecondary,
                            ),
                          ),
                        const Spacer(),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                model.priceLabel ?? '',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: OraTypography.caption(
                                  OraColors.goldSoft,
                                ).copyWith(fontWeight: FontWeight.w700),
                              ),
                            ),
                            IconButton.filled(
                              tooltip: 'Open sample listing',
                              onPressed: onTap,
                              style: IconButton.styleFrom(
                                minimumSize: const Size(44, 44),
                                backgroundColor: OraColors.gold,
                                foregroundColor: OraColors.onPhoto,
                              ),
                              icon: const Icon(Icons.arrow_forward_rounded),
                            ),
                          ],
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
    );
  }
}

class _SampleBadge extends StatelessWidget {
  const _SampleBadge();

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
    decoration: BoxDecoration(
      color: OraColors.gold,
      borderRadius: BorderRadius.circular(OraRadius.pill),
    ),
    child: Text(
      'SAMPLE',
      style: OraTypography.caption(
        OraColors.primaryForeground,
      ).copyWith(fontSize: 9, fontWeight: FontWeight.w800),
    ),
  );
}

class _CardMetric extends StatelessWidget {
  const _CardMetric({required this.text, this.color, this.bold = false});

  final String text;
  final Color? color;
  final bool bold;

  @override
  Widget build(BuildContext context) {
    final style = OraTypography.caption(color ?? OraColors.textSecondary);
    return Text(
      text,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: bold ? style.copyWith(fontWeight: FontWeight.w700) : style,
    );
  }
}

/// Photo-less listings get an intentional cream tile with a centred icon —
/// no text sits on the image area anymore.
class _CardImageEmpty extends StatelessWidget {
  const _CardImageEmpty();

  @override
  Widget build(BuildContext context) => const Center(
    child: Icon(
      Icons.home_work_outlined,
      size: 40,
      color: OraColors.canvasDeep,
    ),
  );
}

class _VerifiedBadge extends StatelessWidget {
  const _VerifiedBadge({required this.isVerified});

  final bool isVerified;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: OraColors.photoChip,
        borderRadius: BorderRadius.circular(OraRadius.pill),
      ),
      child: Text(
        isVerified ? 'Verified host' : 'Not verified',
        maxLines: 1,
        style: OraTypography.caption(
          OraColors.textPrimary,
        ).copyWith(fontSize: 9),
      ),
    );
  }
}
