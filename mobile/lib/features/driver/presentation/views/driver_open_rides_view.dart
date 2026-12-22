import '../../../../core/media/cargo_photo_gallery.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../core/utils/responsive.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/models/ride_category_option.dart';
import '../../../ride/presentation/history/ride_history_display.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_assets.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_location_label.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_map_thumb.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_model.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_participant.dart';
import '../open_ride_display.dart';
import '../view_models/driver_invites_view_model.dart';
import '../view_models/driver_open_rides_view_model.dart';
import '../widgets/driver_invites_section.dart';
import '../widgets/driver_request_card.dart';
import '../widgets/driver_ui_kit.dart';

/// Open ride requests — GET /v1/rides/open. Not nearby / GEO.
class DriverOpenRidesView extends ConsumerStatefulWidget {
  const DriverOpenRidesView({
    super.key,
    this.active = false,
    this.infoText =
        'Available ride requests from Ora\'s servers for approved drivers.',
    this.sheetTitle = 'New Ride Request',
    this.offerLabel = 'Passenger Offer',
    this.invitesSectionLabel = 'Ride requests for you',
    this.serviceTypeOptions = rideHistoryServiceTypes,
    this.categoryOptions = kRideCategoryOptions,
  });

  final bool active;

  /// Copy overrides — logistics partners show delivery wording.
  final String infoText;
  final String sheetTitle;
  final String offerLabel;
  final String invitesSectionLabel;

  /// Browse-filter chip sets. Defaults cover the driver shell (passenger
  /// service types + ride categories); the logistics partner shell passes
  /// cargo-scoped options so filters match what the feed can contain.
  final List<String> serviceTypeOptions;
  final List<RideCategoryOption> categoryOptions;

  @override
  ConsumerState<DriverOpenRidesView> createState() =>
      _DriverOpenRidesViewState();
}

class _DriverOpenRidesViewState extends ConsumerState<DriverOpenRidesView>
    with WidgetsBindingObserver {
  bool _initialLoadRequested = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _maybeLoadInitial();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didUpdateWidget(DriverOpenRidesView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) {
      _maybeLoadInitial();
    }
  }

  /// Battery guard — backgrounded apps must not keep polling; on resume the
  /// pollers either restart their bounded loops or earn a single catch-up
  /// fetch if the lifetime window already closed (post-restore freshness).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final openRides = ref.read(driverOpenRidesViewModelProvider.notifier);
    final invites = ref.read(driverInvitesViewModelProvider.notifier);
    switch (state) {
      case AppLifecycleState.resumed:
        openRides.resumePolling();
        invites.resumePolling();
      case AppLifecycleState.inactive:
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        openRides.pausePolling();
        invites.pausePolling();
    }
  }

  void _maybeLoadInitial() {
    if (!widget.active || _initialLoadRequested) return;
    _initialLoadRequested = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref.read(driverOpenRidesViewModelProvider.notifier).loadInitial();
    });
  }

  /// Pull-to-refresh resyncs the open list AND the invite feed — the invites
  /// otherwise depend solely on the DISPATCH_INVITE FCM nudge, so a missed or
  /// delayed push (or FCM-off local builds) would hide live invitations.
  Future<void> _refreshAll(DriverOpenRidesViewModel vm) async {
    unawaited(ref.read(driverInvitesViewModelProvider.notifier).refresh());
    await vm.refresh();
  }

  Future<void> _openOfferSheet(OpenRide ride) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: OraColors.surfaceElevated,
      builder: (context) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: OpenRideOfferSheet(
            ride: ride,
            sheetTitle: widget.sheetTitle,
            offerLabel: widget.offerLabel,
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.active && !_initialLoadRequested) {
      return const SizedBox.expand();
    }

    final state = ref.watch(driverOpenRidesViewModelProvider);
    final vm = ref.read(driverOpenRidesViewModelProvider.notifier);
    final padding = Responsive.horizontalPadding(context);

    return SafeArea(
      top: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: EdgeInsets.fromLTRB(
              padding,
              OraSpacing.md,
              padding,
              OraSpacing.sm,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.sm,
                    vertical: OraSpacing.xs,
                  ),
                  decoration: BoxDecoration(
                    color: OraColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(OraRadius.pill),
                    border: Border.all(color: OraColors.border),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.info_outline_rounded,
                        size: 14,
                        color: OraColors.goldSharp,
                      ),
                      const SizedBox(width: OraSpacing.xs),
                      Expanded(
                        child: Text(
                          widget.infoText,
                          style: OraTypography.caption(OraColors.textMuted),
                        ),
                      ),
                    ],
                  ),
                ),
                if (state.offerInfoMessage != null) ...[
                  const SizedBox(height: OraSpacing.sm),
                  Text(
                    state.offerInfoMessage!,
                    style: OraTypography.caption(OraColors.textPrimary),
                  ),
                ],
                if (state.offerErrorMessage != null) ...[
                  const SizedBox(height: OraSpacing.sm),
                  Text(
                    state.offerErrorMessage!,
                    style: OraTypography.caption(OraColors.dangerForeground),
                  ),
                ],
                if (state.phase != DriverOpenRidesPhase.initialLoading) ...[
                  const SizedBox(height: OraSpacing.sm),
                  _OpenRidesFilterRow(
                    label: 'Service',
                    children: [
                      OraChip(
                        label: 'Any',
                        selected: state.serviceTypeFilter == null,
                        onTap: () => vm.setServiceTypeFilter(null),
                      ),
                      for (final type in widget.serviceTypeOptions)
                        OraChip(
                          label: historyServiceTypeLabel(type),
                          selected: state.serviceTypeFilter == type,
                          onTap: () => vm.setServiceTypeFilter(type),
                        ),
                    ],
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  _OpenRidesFilterRow(
                    label: 'Category',
                    children: [
                      OraChip(
                        label: 'Any',
                        selected: state.categoryFilter == null,
                        onTap: () => vm.setCategoryFilter(null),
                      ),
                      for (final c in widget.categoryOptions)
                        OraChip(
                          label: c.name,
                          selected: state.categoryFilter == c.id,
                          onTap: () => vm.setCategoryFilter(c.id),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          Expanded(child: _body(context, state, vm, padding)),
        ],
      ),
    );
  }

  Widget _body(
    BuildContext context,
    DriverOpenRidesUiState state,
    DriverOpenRidesViewModel vm,
    double padding,
  ) {
    if (state.phase == DriverOpenRidesPhase.initialLoading) {
      return const Center(child: OraLoadingIndicator());
    }

    if (state.phase == DriverOpenRidesPhase.fatalError) {
      return OraErrorState(
        title: 'Could not load open rides',
        message: state.errorMessage,
        onRetry: vm.retry,
      );
    }

    if (state.phase == DriverOpenRidesPhase.empty) {
      final filtered = state.hasActiveFilters;
      return RefreshIndicator(
        color: OraColors.primary,
        onRefresh: () => _refreshAll(vm),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.symmetric(horizontal: padding),
          children: [
            DriverInvitesSection(
              sectionLabel: widget.invitesSectionLabel,
              sheetTitle: widget.sheetTitle,
              offerLabel: widget.offerLabel,
            ),
            const SizedBox(height: OraSpacing.xxl),
            OraEmptyState(
              title: filtered ? 'No open rides match' : 'No open ride requests',
              message: filtered
                  ? 'No open ride requests match the selected filters. '
                        'Clear them or pull to refresh.'
                  : 'There are currently no open ride requests available. '
                        'Pull to refresh when you want to check again.',
            ),
            if (filtered) ...[
              const SizedBox(height: OraSpacing.md),
              Center(
                child: OraButton(
                  label: 'Clear filters',
                  variant: OraButtonVariant.outline,
                  onPressed: vm.clearFilters,
                ),
              ),
            ],
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: OraColors.primary,
      onRefresh: () => _refreshAll(vm),
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        cacheExtent: 480,
        padding: EdgeInsets.fromLTRB(
          padding,
          OraSpacing.sm,
          padding,
          OraSpacing.xxl,
        ),
        itemCount:
            state.rides.length + 2 + (state.errorMessage != null ? 1 : 0),
        itemBuilder: (context, index) {
          if (index == 0) {
            return Padding(
              padding: const EdgeInsets.only(bottom: OraSpacing.sm),
              child: DriverInvitesSection(
                sectionLabel: widget.invitesSectionLabel,
                sheetTitle: widget.sheetTitle,
                offerLabel: widget.offerLabel,
              ),
            );
          }
          final shifted = index - 1;
          final hasSoftError = state.errorMessage != null;
          if (hasSoftError && shifted == 0) {
            return Padding(
              padding: const EdgeInsets.only(bottom: OraSpacing.sm),
              child: Text(
                state.errorMessage!,
                style: OraTypography.caption(OraColors.dangerForeground),
              ),
            );
          }
          final rideIndex = hasSoftError ? shifted - 1 : shifted;
          if (rideIndex < state.rides.length) {
            final ride = state.rides[rideIndex];
            return Padding(
              key: ValueKey('open_ride_${ride.rideId}'),
              padding: const EdgeInsets.only(bottom: OraSpacing.sm),
              child: DriverRequestCard(
                ride: ride,
                offerDisabled: state.isOffering,
                onTap: () => _openOfferSheet(ride),
              ),
            );
          }
          return _OpenPaginationFooter(state: state, onLoadMore: vm.loadMore);
        },
      ),
    );
  }
}

/// Labelled horizontal chip row — mirrors the ride-history filter rows.
class _OpenRidesFilterRow extends StatelessWidget {
  const _OpenRidesFilterRow({required this.label, required this.children});

  final String label;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: OraTypography.label(OraColors.textSecondary)),
        const SizedBox(height: OraSpacing.xs),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < children.length; i++) ...[
                if (i > 0) const SizedBox(width: OraSpacing.xs),
                children[i],
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class OpenRideOfferSheet extends ConsumerStatefulWidget {
  const OpenRideOfferSheet({
    required this.ride,
    required this.sheetTitle,
    required this.offerLabel,
  });

  final OpenRide ride;
  final String sheetTitle;
  final String offerLabel;

  @override
  ConsumerState<OpenRideOfferSheet> createState() =>
      OpenRideOfferSheetState();
}

class OpenRideOfferSheetState extends ConsumerState<OpenRideOfferSheet> {
  bool _counterMode = false;
  late final TextEditingController _amountController;
  Timer? _ticker;
  Duration? _remaining;
  Duration _window = Duration.zero;

  @override
  void initState() {
    super.initState();
    _amountController = TextEditingController(
      text: openRideOfferRupeesFieldText(widget.ride.passengerOfferMinor),
    );
    final expiresAt = DateTime.tryParse(widget.ride.expiresAt);
    if (expiresAt != null) {
      final left = expiresAt.difference(DateTime.now());
      if (left > Duration.zero) {
        _remaining = left;
        _window = left;
        _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
          final next = expiresAt.difference(DateTime.now());
          if (!mounted) return;
          if (next <= Duration.zero) {
            _ticker?.cancel();
          }
          setState(() => _remaining = next);
        });
      }
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _amountController.dispose();
    super.dispose();
  }

  /// Live ride for [widget.ride]'s id — the feed's bounded polling keeps
  /// `state.rides` fresh, so an open sheet must not keep showing (or
  /// submitting against) the snapshot it was opened with. Falls back to
  /// the snapshot once the ride drops out of the list.
  OpenRide _liveRide(DriverOpenRidesUiState state) {
    for (final r in state.rides) {
      if (r.rideId == widget.ride.rideId) return r;
    }
    return widget.ride;
  }

  Future<void> _submit({required bool counter}) async {
    final ride = _liveRide(ref.read(driverOpenRidesViewModelProvider));
    final amountMinor = counter
        ? parseOpenRideOfferRupeesToMinor(_amountController.text)
        : ride.passengerOfferMinor;
    if (amountMinor == null) return;
    final vm = ref.read(driverOpenRidesViewModelProvider.notifier);
    await vm.submitOffer(
      ride: ride,
      type: counter ? 'DRIVER_COUNTEROFFER' : 'PASSENGER_PRICE_ACCEPTED',
      amountMinor: amountMinor,
    );
    if (!mounted) return;
    final after = ref.read(driverOpenRidesViewModelProvider);
    final success =
        after.lastCreatedOffer?.rideId == widget.ride.rideId &&
        after.offerErrorMessage == null;
    final removed = !after.rides.any((r) => r.rideId == widget.ride.rideId);
    if (success || removed) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(driverOpenRidesViewModelProvider);
    final offering = state.offeringRideId == widget.ride.rideId;
    final ride = _liveRide(state);
    final distanceLabel = formatOpenRideDistanceKm(ride.distanceKm);
    final durationLabel = formatOpenRideDurationMin(ride.estimatedDurationMin);

    return SafeArea(
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            DriverRequestSheetHeader(
              title: widget.sheetTitle,
              onBack: offering ? null : () => Navigator.of(context).pop(),
              trailing:
                  (_remaining != null && _remaining! > Duration.zero)
                  ? DriverCountdownRing(
                      remaining: _remaining!,
                      total: _window,
                      bright: true,
                    )
                  : null,
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                OraSpacing.lg,
                OraSpacing.sm,
                OraSpacing.lg,
                OraSpacing.lg,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                children: [
                  RideCardMapBanner(
                    pickupLat: ride.pickup.lat,
                    pickupLng: ride.pickup.lng,
                    destinationLat: ride.destination.lat,
                    destinationLng: ride.destination.lng,
                    height: 118,
                    carAssetPath: RideCardAssets.carWhite,
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  DriverRouteCard(
                    pickupLabel: rideCardLocationLabel(ride.pickup),
                    destinationLabel: rideCardLocationLabel(ride.destination),
                    pickupCaption: distanceLabel != null
                        ? 'Pickup ($distanceLabel)'
                        : 'Pickup',
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  Row(
                    children: [
                      if (distanceLabel != null) ...[
                        DriverStatPill(
                          icon: Icons.route_rounded,
                          label: distanceLabel,
                        ),
                        const SizedBox(width: OraSpacing.xs),
                      ],
                      if (durationLabel != null) ...[
                        DriverStatPill(
                          icon: Icons.schedule_rounded,
                          label: durationLabel,
                        ),
                        const SizedBox(width: OraSpacing.xs),
                      ],
                      DriverStatPill(
                        icon: Icons.directions_car_rounded,
                        label: ride.paymentMethod,
                      ),
                      if (ride.womenOnly) ...[
                        const SizedBox(width: OraSpacing.xs),
                        const DriverStatPill(
                          icon: Icons.female_rounded,
                          label: 'Women only',
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  // Ora Move — complete cargo manifest as saved on the
                  // request, so the partner can judge the job fully before
                  // accepting or offering. Server projection only; contact
                  // details stay hidden until assignment.
                  if (ride.cargo != null) ...[
                    _CargoManifestCard(cargo: ride.cargo!),
                    const SizedBox(height: OraSpacing.sm),
                  ],
                  const SizedBox(height: OraSpacing.sm),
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
                  DriverOfferCard(
                    label: widget.offerLabel,
                    amountLabel: formatOpenRideFareMinor(
                      ride.passengerOfferMinor,
                    ),
                    onEdit: offering
                        ? null
                        : () => setState(() => _counterMode = !_counterMode),
                    trailing: Image.asset(
                      'assets/driver_tiles/wallet_3d.png',
                      width: 56,
                      height: 56,
                      filterQuality: FilterQuality.medium,
                    ),
                  ),
                  if (_counterMode) ...[
                    const SizedBox(height: OraSpacing.md),
                    OraTextField(
                      controller: _amountController,
                      label: 'Your offer',
                      hint: 'Amount in PKR',
                      keyboardType: TextInputType.number,
                      enabled: !offering,
                    ),
                  ],
                  if (state.offerErrorMessage != null) ...[
                    const SizedBox(height: OraSpacing.sm),
                    Text(
                      state.offerErrorMessage!,
                      style: OraTypography.caption(OraColors.dangerForeground),
                    ),
                  ],
                  const SizedBox(height: OraSpacing.lg),
                  if (_counterMode) ...[
                    DriverActionButton(
                      label: 'Send offer',
                      isLoading: offering,
                      onPressed: offering ? null : () => _submit(counter: true),
                    ),
                    const SizedBox(height: OraSpacing.sm),
                    OraButton(
                      label: 'Accept ${formatOpenRideFareMinor(ride.passengerOfferMinor)} instead',
                      variant: OraButtonVariant.outline,
                      onPressed: offering
                          ? null
                          : () => _submit(counter: false),
                    ),
                  ] else
                    Row(
                      children: [
                        Expanded(
                          child: DriverActionButton.accept(
                            label:
                                'Accept ${formatOpenRideFareMinor(ride.passengerOfferMinor)}',
                            isLoading: offering,
                            onPressed: offering
                                ? null
                                : () => _submit(counter: false),
                          ),
                        ),
                        const SizedBox(width: OraSpacing.sm),
                        Expanded(
                          child: OraButton(
                            label: 'Custom price',
                            variant: OraButtonVariant.outline,
                            onPressed: offering
                                ? null
                                : () => setState(() => _counterMode = true),
                          ),
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OpenPaginationFooter extends StatelessWidget {
  const _OpenPaginationFooter({required this.state, required this.onLoadMore});

  final DriverOpenRidesUiState state;
  final Future<void> Function() onLoadMore;

  @override
  Widget build(BuildContext context) {
    if (state.paginationError != null) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: Column(
          children: [
            Text(
              state.paginationError!,
              textAlign: TextAlign.center,
              style: OraTypography.caption(OraColors.dangerForeground),
            ),
            const SizedBox(height: OraSpacing.sm),
            OraButton(
              label: 'Retry load more',
              variant: OraButtonVariant.outline,
              onPressed: onLoadMore,
            ),
          ],
        ),
      );
    }

    if (state.isLoadingMore) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: OraSpacing.lg),
        child: Center(child: OraLoadingIndicator()),
      );
    }

    if (state.hasMore) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: OraButton(
          label: 'Load more',
          variant: OraButtonVariant.outline,
          onPressed: state.canLoadMore ? onLoadMore : null,
        ),
      );
    }

    if (state.rides.isNotEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: Text(
          'End of open rides from server',
          textAlign: TextAlign.center,
          style: OraTypography.caption(OraColors.textMuted),
        ),
      );
    }

    return const SizedBox.shrink();
  }
}

/// Ora Move — saved cargo manifest for offer evaluation: type, weight,
/// packages, dimensions, flags and handling notes exactly as booked.
class _CargoManifestCard extends StatelessWidget {
  const _CargoManifestCard({required this.cargo});

  final Map<String, Object?> cargo;

  String? _str(String key) {
    final v = cargo[key];
    if (v is! String) return null;
    final t = v.trim();
    return t.isEmpty ? null : t;
  }

  String? _dimensions() {
    final raw = cargo['dimensionsCm'];
    if (raw is! Map) return null;
    final dims = raw.cast<String, Object?>();
    final l = dims['lengthCm'];
    final w = dims['widthCm'];
    final h = dims['heightCm'];
    if (l == null || w == null || h == null) return null;
    return '$l × $w × $h cm';
  }

  @override
  Widget build(BuildContext context) {
    final rows = <(String, String)>[];
    final shipment = _str('shipmentType');
    final destinationCity = _str('destinationCity');
    if (shipment != null) {
      final citySuffix = destinationCity != null ? ' → $destinationCity' : '';
      rows.add(('Shipment', '$shipment$citySuffix'));
    }
    final cargoType = _str('cargoType');
    if (cargoType != null) rows.add(('Cargo type', cargoType));
    final weight = cargo['weightKg'];
    if (weight != null) rows.add(('Weight', '${weight}kg'));
    final packages = cargo['packageCount'];
    if (packages != null) rows.add(('Packages', '$packages'));
    final dims = _dimensions();
    if (dims != null) rows.add(('Dimensions (L×W×H)', dims));
    final flags = <String>[
      if (cargo['fragile'] == true) 'Fragile',
      if (cargo['heavyCargo'] == true) 'Heavy cargo',
    ];
    if (flags.isNotEmpty) rows.add(('Flags', flags.join(' · ')));
    final description = _str('description');
    if (description != null) rows.add(('Description', description));
    final handling = _str('handlingInstructions');
    if (handling != null) rows.add(('Handling', handling));

    return Container(
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.navyElevated,
        borderRadius: BorderRadius.circular(OraRadius.card),
        border: Border.all(color: OraColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.inventory_2_outlined,
                size: 15,
                color: OraColors.tealBright,
              ),
              const SizedBox(width: OraSpacing.xs),
              Text(
                'Cargo manifest',
                style: OraTypography.label(OraColors.textSecondary),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          if (cargoPhotosOf(cargo).isNotEmpty) ...[
            CargoPhotoGallery(photos: cargoPhotosOf(cargo)),
            const SizedBox(height: OraSpacing.sm),
          ],
          for (final row in rows) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: 132,
                  child: Text(
                    row.$1,
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                ),
                Expanded(
                  child: Text(
                    row.$2,
                    style: OraTypography.caption(OraColors.textPrimary)
                        .copyWith(fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
            if (row != rows.last) const SizedBox(height: OraSpacing.xs),
          ],
        ],
      ),
    );
  }
}
