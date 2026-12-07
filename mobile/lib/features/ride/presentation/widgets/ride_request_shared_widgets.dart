/// Shared presentational widgets for the ride-request flow — used by both the
/// original map composer and the dedicated logistics request form. Extracted
/// verbatim; purely presentational.
library;

import 'package:flutter/material.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../domain/models/cargo_draft.dart';
import '../../domain/models/passenger_city.dart';
import '../../domain/models/resolved_passenger_location.dart';
import '../../domain/ports/pricing_estimate_port.dart';
import '../offers/offer_display.dart';
import '../view_models/ride_request_view_model.dart';

class ProposalCard extends StatelessWidget {
  const ProposalCard({super.key, 
    required this.title,
    required this.location,
    required this.onConfirm,
    this.nameUnresolved = false,
    this.onRetryName,
    this.onAdjustOnMap,
    this.onSave,
  });

  final String title;
  final ResolvedPassengerLocation location;
  final VoidCallback onConfirm;

  /// Coordinates are authoritative but no place name resolved — explain and
  /// offer a name-only retry (never re-runs GPS or blocks confirm).
  final bool nameUnresolved;
  final VoidCallback? onRetryName;

  /// MAP-PIN-ADJUST: expands the map in set-point mode for this endpoint.
  final VoidCallback? onAdjustOnMap;

  /// SAVED-PLACES: save this proposed point as a favorite (optional).
  final VoidCallback? onSave;

  @override
  Widget build(BuildContext context) {
    final sourceLabel = switch (location.source) {
      PassengerLocationSource.gps => 'Current location',
      PassengerLocationSource.place => 'Place search',
      PassengerLocationSource.mapPin => 'Map pin',
      PassengerLocationSource.savedPlace => 'Saved place',
      PassengerLocationSource.recent => 'Recent destination',
    };

    return Padding(
      padding: const EdgeInsets.only(top: OraSpacing.sm),
      child: OraCard(
        padding: const EdgeInsets.all(OraSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              location.displayLabel,
              style: OraTypography.bodyEmphasis(OraColors.textPrimary),
            ),
            const SizedBox(height: OraSpacing.xxs),
            Text(
              sourceLabel,
              style: OraTypography.caption(OraColors.textMuted),
            ),
            // GPS fix accuracy — shown only when the provider reported it.
            // Distinct from address accuracy; never invents a value.
            if (location.horizontalAccuracyMeters != null) ...[
              const SizedBox(height: OraSpacing.xxs),
              Text(
                'GPS fix accuracy ±'
                '${location.horizontalAccuracyMeters!.round()} m',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ],
            if (nameUnresolved) ...[
              const SizedBox(height: OraSpacing.xxs),
              Text(
                location.source == PassengerLocationSource.mapPin
                    ? 'Couldn\'t fetch a place name — the pinned point is '
                          'still used. Tap "Adjust on map" to move it, or '
                          'search above.'
                    : 'Couldn\'t fetch a place name — your exact position is '
                          'still used. Tap "Adjust on map" to move the pin, or '
                          'search above.',
                style: OraTypography.caption(OraColors.textMuted),
              ),
              if (onRetryName != null)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: onRetryName,
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(0, 32),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: const Text('Retry name lookup'),
                  ),
                ),
            ],
            const SizedBox(height: OraSpacing.sm),
            OraButton(label: title, onPressed: onConfirm),
            if (onAdjustOnMap != null || onSave != null)
              Row(
                children: [
                  if (onAdjustOnMap != null)
                    TextButton.icon(
                      onPressed: onAdjustOnMap,
                      icon: const Icon(
                        Icons.edit_location_alt_outlined,
                        size: 18,
                      ),
                      label: const Text('Adjust on map'),
                      style: TextButton.styleFrom(
                        padding: EdgeInsets.zero,
                        minimumSize: const Size(0, 32),
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                  if (onAdjustOnMap != null && onSave != null)
                    const SizedBox(width: OraSpacing.sm),
                  if (onSave != null)
                    TextButton.icon(
                      onPressed: onSave,
                      icon: const Icon(Icons.bookmark_add_outlined, size: 18),
                      label: const Text('Save place'),
                      style: TextButton.styleFrom(
                        padding: EdgeInsets.zero,
                        minimumSize: const Size(0, 32),
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class PricingCard extends StatelessWidget {
  const PricingCard({super.key, 
    required this.state,
    required this.onRetry,
    required this.onOfferDraftChanged,
  });

  final RideRequestUiState state;
  final VoidCallback onRetry;
  final ValueChanged<String> onOfferDraftChanged;

  @override
  Widget build(BuildContext context) {
    if (state.pricingStatus == PricingStatus.loading) {
      return OraCard(
        padding: const EdgeInsets.all(OraSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Estimated fare',
              style: OraTypography.label(OraColors.textSecondary),
            ),
            const SizedBox(height: OraSpacing.sm),
            const LinearProgressIndicator(minHeight: 2),
            const SizedBox(height: OraSpacing.xs),
            Text(
              'Getting a price for this trip…',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
        ),
      );
    }

    if (state.hasUsablePricing && state.pricingEstimate != null) {
      final estimate = state.pricingEstimate!;
      final fare = formatOfferAmountMinor(
        estimate.recommendedFareMinor,
        estimate.currency,
      );
      final minFare = formatOfferAmountMinor(
        estimate.offerBoundMinMinor,
        estimate.currency,
      );
      final maxFare = formatOfferAmountMinor(
        estimate.offerBoundMaxMinor,
        estimate.currency,
      );
      final distance = _formatDistanceKm(estimate.distanceKm);
      final duration = _formatDurationMin(estimate.durationMin);

      return OraCard(
        padding: const EdgeInsets.all(OraSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Estimated fare',
              style: OraTypography.label(OraColors.textSecondary),
            ),
            const SizedBox(height: OraSpacing.xxs),
            Text(fare, style: OraTypography.headline(OraColors.textPrimary)),
            const SizedBox(height: OraSpacing.xxs),
            Text(
              'Guidance only — set your offer below.',
              style: OraTypography.caption(OraColors.textMuted),
            ),
            const SizedBox(height: OraSpacing.xs),
            Text(
              'Offer range $minFare – $maxFare',
              style: OraTypography.body(OraColors.textSecondary),
            ),
            const SizedBox(height: OraSpacing.xs),
            Text(
              '$distance · $duration',
              style: OraTypography.caption(OraColors.textMuted),
            ),
            const SizedBox(height: OraSpacing.md),
            PassengerOfferField(
              key: ValueKey<String>(estimate.pricingSnapshotId),
              draftText: state.passengerOfferDraftText,
              errorText: state.passengerOfferError,
              enabled: state.phase != RideRequestPhase.submitting,
              onChanged: onOfferDraftChanged,
            ),
          ],
        ),
      );
    }

    final message =
        state.pricingDisplayError ??
        'Pricing isn\'t available right now. Please try again later.';
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Estimated fare',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Text(message, style: OraTypography.body(OraColors.danger)),
          const SizedBox(height: OraSpacing.sm),
          OraButton(label: 'Retry pricing', onPressed: onRetry),
        ],
      ),
    );
  }
}

String _formatDistanceKm(double km) {
  final rounded = km >= 10 ? km.toStringAsFixed(0) : km.toStringAsFixed(1);
  return '$rounded km';
}

String _formatDurationMin(double minutes) {
  final whole = minutes.round();
  return '~$whole min';
}

/// Ora Move — intercity route cities. The pickup city doubles as the pricing
/// city; the destination city is stored on the cargo manifest and must differ.
class CargoCitiesCard extends StatelessWidget {
  const CargoCitiesCard({super.key, required this.state, required this.vm});

  final RideRequestUiState state;
  final RideRequestViewModel vm;

  @override
  Widget build(BuildContext context) {
    final destinationSlug = state.cargo.destinationCitySlug;
    final sameCity =
        destinationSlug != null && destinationSlug == state.citySlug;
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Pickup city',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            passengerCityLabel(state.citySlug) ?? 'Select pickup city',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final city in kPassengerCityOptions)
                OraChip(
                  label: city.label,
                  selected: state.citySlug == city.id,
                  onTap: () => vm.setCitySlug(city.id),
                ),
            ],
          ),
          const SizedBox(height: OraSpacing.md),
          Text(
            'Destination city',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          if (destinationSlug == null) ...[
            const SizedBox(height: OraSpacing.xxs),
            Text(
              'Required for intercity shipments.',
              style: OraTypography.caption(OraColors.goldSoft),
            ),
          ],
          const SizedBox(height: OraSpacing.xs),
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final city in kPassengerCityOptions)
                OraChip(
                  label: city.label,
                  selected: destinationSlug == city.id,
                  onTap: () => vm.updateCargo(
                    state.cargo.copyWith(destinationCity: city.id),
                  ),
                ),
            ],
          ),
          if (sameCity) ...[
            const SizedBox(height: OraSpacing.xs),
            Text(
              'Destination city must differ from the pickup city.',
              style: OraTypography.caption(OraColors.danger),
            ),
          ],
        ],
      ),
    );
  }
}

/// Ora Move — cargo manifest form shown in the compose pane when
/// serviceType == 'move'. Server re-validates every field on create.
/// Ora Move — review-pane cargo summary; the manifest itself is edited in
/// compose (too many fields for an inline editor).
class CargoSummaryCard extends StatelessWidget {
  const CargoSummaryCard({super.key, required this.state});

  final RideRequestUiState state;

  @override
  Widget build(BuildContext context) {
    final cargo = state.cargo;
    final destinationCity = passengerCityLabel(cargo.destinationCitySlug);
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Cargo', style: OraTypography.label(OraColors.textSecondary)),
          const SizedBox(height: OraSpacing.xs),
          Text(
            cargo.isIntercity
                ? 'Intercity shipment'
                : 'Intracity shipment',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          if (cargo.isIntercity) ...[
            const SizedBox(height: OraSpacing.xxs),
            Text(
              '${passengerCityLabel(state.citySlug) ?? 'Pickup city'} → '
              '${destinationCity ?? 'destination city not set'}',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
          const SizedBox(height: OraSpacing.xs),
          if (state.hasValidCargo)
            Text(
              '${cargo.description.trim()} — '
              '${cargoTypeLabel(cargo.cargoType).toLowerCase()} · '
              '${cargo.weightKg} kg × ${cargo.packageCount} pkg · '
              '${cargo.lengthCm}×${cargo.widthCm}×${cargo.heightCm} cm'
              '${cargo.fragile ? ' · fragile' : ''}'
              '${cargo.heavyCargo ? ' · heavy' : ''}',
              style: OraTypography.bodyEmphasis(OraColors.textPrimary),
            )
          else
            Text(
              cargo.firstError ?? 'Cargo details are incomplete.',
              style: OraTypography.body(OraColors.goldSoft),
            ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            '${cargo.senderName.trim().isEmpty ? 'Sender' : cargo.senderName.trim()} → '
            '${cargo.receiverName.trim().isEmpty ? 'Receiver' : cargo.receiverName.trim()}',
            style: OraTypography.caption(OraColors.textMuted),
          ),
          if (!state.hasValidCargo) ...[
            const SizedBox(height: OraSpacing.xs),
            Text(
              'Go back to complete the cargo details.',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
        ],
      ),
    );
  }
}

class PassengerOfferField extends StatefulWidget {
  const PassengerOfferField({super.key,
    required this.draftText,
    required this.errorText,
    required this.enabled,
    required this.onChanged,
  });

  final String draftText;
  final String? errorText;
  final bool enabled;
  final ValueChanged<String> onChanged;

  @override
  State<PassengerOfferField> createState() => PassengerOfferFieldState();
}

class PassengerOfferFieldState extends State<PassengerOfferField> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.draftText);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // OraTextField paints the label as a sibling Text, so TalkBack would only
    // hear the bare digits. Attach identifier + label onto the child TextField
    // semantics — do NOT set textField/value here (that made Android expose a
    // non-clickable EditText and blocked physical focus/typing).
    return Semantics(
      identifier: 'passenger_offer_field',
      label: 'Your offer',
      child: OraTextField(
        controller: _controller,
        label: 'Your offer',
        hint: 'Amount in PKR',
        errorText: widget.errorText,
        enabled: widget.enabled,
        keyboardType: TextInputType.number,
        textInputAction: TextInputAction.done,
        onChanged: widget.onChanged,
      ),
    );
  }
}

class CityRow extends StatelessWidget {
  const CityRow({super.key, 
    required this.citySlug,
    required this.onSelectCity,
    this.title = 'City',
  });

  final String? citySlug;
  final ValueChanged<String> onSelectCity;
  final String title;

  @override
  Widget build(BuildContext context) {
    final label = passengerCityLabel(citySlug) ?? 'Select city';
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: OraTypography.label(OraColors.textSecondary)),
          const SizedBox(height: OraSpacing.xs),
          Text(label, style: OraTypography.bodyEmphasis(OraColors.textPrimary)),
          if (citySlug == null) ...[
            const SizedBox(height: OraSpacing.xxs),
            Text(
              'Needed for pricing. Choose the city for this trip.',
              style: OraTypography.caption(OraColors.goldSoft),
            ),
          ],
          const SizedBox(height: OraSpacing.sm),
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final city in kPassengerCityOptions)
                OraChip(
                  label: city.label,
                  selected: citySlug == city.id,
                  onTap: () => onSelectCity(city.id),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
