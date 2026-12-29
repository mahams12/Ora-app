/// Ora Move — dedicated logistics booking form.
///
/// Replaces the map-background/bottom-sheet composer for `serviceType=move`
/// with a clean scrollable full-page form (cream/beige + orange Ora theme).
/// Rides/courier continue using the original composer — this screen is
/// reached only for move bookings via the `ride-request` route branch.
///
/// The form drives the SAME [RideRequestViewModel] pipeline as the composer:
/// identical validation, pricing, and create-ride contract. Nothing here
/// re-implements backend rules.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/widgets.dart';
import '../../../../ride/domain/models/cargo_draft.dart';
import '../../../../ride/domain/models/resolved_passenger_location.dart';
import '../../../../../app/di/providers.dart';
import '../../../../ride/domain/models/ride_category_option.dart';
import '../../../../ride/presentation/models/ride_map_preview_model.dart';
import '../../../../ride/presentation/view_models/ride_request_view_model.dart';
import '../../../../ride/presentation/widgets/cargo_manifest_section.dart';
import '../../../../ride/presentation/widgets/ride_map_preview.dart';
import '../../../../ride/presentation/widgets/ride_request_shared_widgets.dart';
import '../../../../saved_places/presentation/view_models/passenger_places_view_model.dart';
import '../../../../saved_places/presentation/widgets/passenger_places_sections.dart';
import '../../../catalogue/catalogue_models.dart';
import '../../../catalogue/catalogue_provider.dart';
import '../../../data/listing_photo_codec.dart';
import '../widgets/center_pin_map_picker.dart';

class LogisticsRequestView extends ConsumerStatefulWidget {
  const LogisticsRequestView({
    super.key,
    this.initialCategoryId,
    this.initialServiceType,
    this.renewRideId,
  });

  final String? initialCategoryId;
  final String? initialServiceType;

  /// Renew-Order deep-link — when set, the prior request is fetched and the
  /// form is prefilled (locations confirmed, cargo verbatim, vehicle class).
  final String? renewRideId;

  @override
  ConsumerState<LogisticsRequestView> createState() =>
      _LogisticsRequestViewState();
}

class _LogisticsRequestViewState extends ConsumerState<LogisticsRequestView> {
  late final TextEditingController _pickupController;
  late final TextEditingController _destinationController;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _pickupController = TextEditingController();
    _destinationController = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final vm = ref.read(rideRequestViewModelProvider.notifier);
      vm.seedServiceType(widget.initialServiceType ?? 'move');
      // Vehicle memory: the logistics menu deep-links carry the chosen
      // category — it arrives preselected in the form.
      vm.seedCategory(widget.initialCategoryId);
      final renewId = widget.renewRideId;
      if (renewId != null && renewId.isNotEmpty) {
        unawaited(_seedRenewal(renewId));
      }
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _pickupController.dispose();
    _destinationController.dispose();
    super.dispose();
  }

  Future<void> _showGateSheet(String title, String message) {
    return showModalBottomSheet<void>(
      context: context,
      builder: (context) => Padding(
        padding: const EdgeInsets.all(OraSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: OraTypography.title(OraColors.textPrimary)),
            const SizedBox(height: OraSpacing.xs),
            Text(message, style: OraTypography.body(OraColors.textSecondary)),
            const SizedBox(height: OraSpacing.md),
            OraButton(label: 'OK', onPressed: () => Navigator.of(context).pop()),
          ],
        ),
      ),
    );
  }

  /// Ora Move — canonical granular categories, with catalogue names
  /// verbatim where the group overlaps, plus any catalogue logistics
  /// group not already covered. Group ids ARE backend categories now,
  /// so entries dedupe by id.
  static List<RideCategoryOption> _mergedVehicleOptions(
    MarketplaceCatalogue? catalogue,
  ) {
    final byId = <String, RideCategoryOption>{
      for (final o in kMoveCategoryOptions) o.id: o,
    };
    if (catalogue != null) {
      for (final group in catalogue.logistics) {
        byId[group.id] = RideCategoryOption(
          id: group.id,
          name: group.name,
          blurb: group.blurb,
          icon: _vehicleGroupIcon(group.id),
        );
      }
    }
    return byId.values.toList();
  }

  static IconData _vehicleGroupIcon(String groupId) => switch (groupId) {
    'bikes' => Icons.two_wheeler_rounded,
    'three_wheeler' => Icons.electric_rickshaw,
    'pickups' => Icons.local_shipping_outlined,
    'vans' => Icons.airport_shuttle_rounded,
    'trucks' => Icons.local_shipping_rounded,
    'trailers' => Icons.inventory_2_outlined,
    'specialized' => Icons.precision_manufacturing,
    'freight' => Icons.public,
    'freight_air' => Icons.flight_takeoff_rounded,
    'freight_rail' => Icons.train_rounded,
    'freight_sea' => Icons.directions_boat_rounded,
    _ => Icons.local_shipping_rounded,
  };

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(rideRequestViewModelProvider);
    final vm = ref.read(rideRequestViewModelProvider.notifier);
    final placesState = ref.watch(passengerPlacesProvider);
    final catalogue = ref.watch(catalogueProvider).valueOrNull;
    final vehicleOptions = _mergedVehicleOptions(catalogue);
    RideCategoryOption? selectedVehicleOption;
    for (final option in vehicleOptions) {
      if (option.id == state.selectedMoveOptionId) {
        selectedVehicleOption = option;
        break;
      }
    }
    final selectedVehicle = selectedVehicleOption ?? state.selectedCategory;

    ref.listen(rideRequestViewModelProvider, (prev, next) {
      if (next.phase == RideRequestPhase.created && next.createdRide != null) {
        final rideId = next.createdRide!.rideId;
        context.go(AppRoutes.offersInboxPath(rideId));
        return;
      }
      if (next.phase == RideRequestPhase.blocked &&
          next.blockReason != null &&
          prev?.phase != RideRequestPhase.blocked) {
        final reason = next.blockReason!;
        final title = switch (reason) {
          RideRequestBlockReason.incomplete => 'Almost there',
          RideRequestBlockReason.pricingUnavailable => 'Pricing unavailable',
          RideRequestBlockReason.locationUnavailable => 'Location unavailable',
          RideRequestBlockReason.parcelIncomplete => 'Details needed',
          RideRequestBlockReason.cargoIncomplete => 'Cargo details needed',
        };
        _showGateSheet(title, vm.messageFor(reason)).then((_) {
          if (mounted) vm.clearBlocked();
        });
      }
    });

    return Scaffold(
      backgroundColor: OraColors.canvas,
      resizeToAvoidBottomInset: true,
      appBar: AppBar(
        backgroundColor: OraColors.canvas,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: OraColors.textPrimary),
          onPressed: () {
            if (state.phase == RideRequestPhase.review) {
              vm.goToCompose();
            } else if (context.canPop()) {
              context.pop();
            } else {
              context.go(AppRoutes.home);
            }
          },
        ),
        title: Text(
          'New Logistics Request',
          style: OraTypography.title(OraColors.textPrimary),
        ),
        centerTitle: true,
      ),
      body: SafeArea(
        child: state.phase == RideRequestPhase.submitting
            ? const Center(
                child: OraLoadingIndicator(message: 'Sending your request…'),
              )
            : state.phase == RideRequestPhase.error
                ? OraErrorState(
                    title: 'Request failed',
                    message: state.errorMessage ??
                        'Something went wrong. Please try again.',
                    onRetry: vm.retryAfterError,
                  )
                : state.phase == RideRequestPhase.review
                    ? _LogisticsReviewPane(
                        state: state,
                        vehicleName: selectedVehicle.name,
                        canSubmit: vm.canSubmitRideRequest,
                        onSubmit: vm.submit,
                        onRetryPricing: vm.retryPricing,
                        onOfferDraftChanged: vm.setPassengerOfferDraft,
                        onEditLocations: vm.goToCompose,
                      )
                    : _buildForm(
                        context,
                        state,
                        vm,
                        placesState,
                        selectedVehicle,
                      ),
      ),
    );
  }

  Widget _buildForm(
    BuildContext context,
    RideRequestUiState state,
    RideRequestViewModel vm,
    PassengerPlacesUiState placesState,
    RideCategoryOption selectedVehicle,
  ) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Column(
      children: [
        Expanded(
          child: ListView(
            controller: _scrollController,
            padding: EdgeInsets.fromLTRB(
              OraSpacing.md,
              OraSpacing.sm,
              OraSpacing.md,
              OraSpacing.lg + bottomInset,
            ),
            children: [
              // ── A. Shipment type ──────────────────────────────────────
              _SectionCard(
                title: 'Shipment type',
                subtitle: 'Within the same city, or between different cities.',
                child: Wrap(
                  spacing: OraSpacing.xs,
                  runSpacing: OraSpacing.xs,
                  children: [
                    OraChip(
                      label: 'Intracity',
                      leading: const Icon(
                        Icons.location_city_outlined,
                        size: 16,
                        color: OraColors.textSecondary,
                      ),
                      selected: state.cargo.shipmentType == 'intracity',
                      onTap: () => vm.selectShipmentType('intracity'),
                    ),
                    // Bikes, three-wheelers and loader rickshaws ship
                    // intracity only — hide Intercity for those groups.
                    if (!kIntracityOnlyMoveCategoryIds.contains(
                      state.categoryId,
                    ))
                      OraChip(
                        label: 'Intercity',
                        leading: const Icon(
                          Icons.public_outlined,
                          size: 16,
                          color: OraColors.textSecondary,
                        ),
                        selected: state.cargo.shipmentType == 'intercity',
                        onTap: () => vm.selectShipmentType('intercity'),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: OraSpacing.md),

              // ── B. Pickup & drop-off ──────────────────────────────────
              _SectionCard(
                title: 'Pickup & drop-off',
                subtitle: 'Search a place, use your current location, or set '
                    'a point on the map. Confirm each point before continuing.',
                child: _buildLocationSection(state, vm, placesState),
              ),
              const SizedBox(height: OraSpacing.md),

              // Intercity — destination city picker (shared widget).
              if (state.cargo.isIntercity) ...[
                CargoCitiesCard(state: state, vm: vm),
                const SizedBox(height: OraSpacing.md),
              ],

              // ── C. Vehicle type ───────────────────────────────────────
              // Vehicle choice is primary on the Logistics screen — the form
              // shows only that selection (go back to change it).
              _SectionCard(
                title: 'Vehicle type',
                subtitle: 'Chosen on the Logistics screen — go back there to '
                    'pick a different vehicle class or group.',
                child: _VehicleOptionRow(
                  option: selectedVehicle,
                  selected: true,
                ),
              ),

              // Freight requests must name the mode — air, rail or sea —
              // so pricing and partner offers match the real shipment.
              if (kFreightMoveCategoryIds.contains(state.categoryId)) ...[
                const SizedBox(height: OraSpacing.md),
                _SectionCard(
                  title: 'Freight mode',
                  subtitle: 'How is this shipment actually moving?',
                  child: Wrap(
                    spacing: OraSpacing.xs,
                    runSpacing: OraSpacing.xs,
                    children: [
                      for (final mode in const [
                        'freight_air',
                        'freight_rail',
                        'freight_sea',
                      ])
                        OraChip(
                          label:
                              moveCategoryById(mode)?.name ?? mode,
                          leading: Icon(
                            _vehicleGroupIcon(mode),
                            size: 16,
                            color: OraColors.textSecondary,
                          ),
                          selected: state.categoryId == mode,
                          onTap: () => vm.selectCategory(mode),
                        ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: OraSpacing.md),

              // ── D/F/G. Cargo details + contacts + instructions ────────
              CargoManifestSection(
                cargo: state.cargo,
                onChanged: vm.updateCargo,
              ),
              const SizedBox(height: OraSpacing.md),

              // ── E. Delivery time ──────────────────────────────────────
              _DeliveryTimeSection(
                cargo: state.cargo,
                onChanged: vm.updateCargo,
              ),
              const SizedBox(height: OraSpacing.md),

              // ── H. Cargo photos ───────────────────────────────────────
              _CargoPhotosSection(
                cargo: state.cargo,
                onChanged: vm.updateCargo,
              ),
                  ],
          ),
        ),

        // ── Bottom action area ──────────────────────────────────────────
        Container(
          decoration: const BoxDecoration(
            color: OraColors.surfaceElevated,
            border: Border(top: BorderSide(color: OraColors.border)),
          ),
          padding: EdgeInsets.fromLTRB(
            OraSpacing.md,
            OraSpacing.sm,
            OraSpacing.md,
            OraSpacing.sm + MediaQuery.viewPaddingOf(context).bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              OraButton(
                label: 'Review request',
                leadingIcon: Icons.local_shipping_outlined,
                onPressed: vm.goToReview,
              ),
              const SizedBox(height: OraSpacing.sm),
              Row(
                children: [
                  Expanded(
                    child: OraButton(
                      label: 'New Request',
                      variant: OraButtonVariant.outline,
                      leadingIcon: Icons.add_outlined,
                      onPressed: () => _resetForm(vm),
                    ),
                  ),
                  const SizedBox(width: OraSpacing.sm),
                  Expanded(
                    child: OraButton(
                      label: 'Previous Requests',
                      variant: OraButtonVariant.outline,
                      leadingIcon: Icons.history_outlined,
                      onPressed: () =>
                          context.push(AppRoutes.logisticsRequestsHistory),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  /// Loads the prior request and prefills the draft. Failures surface as a
  /// snackbar — the blank form stays usable either way.
  Future<void> _seedRenewal(String rideId) async {
    try {
      final ride = await ref.read(getRideUseCaseProvider)(rideId);
      if (!mounted || ride.serviceType != 'move') return;
      final cargo = ride.cargo;
      if (cargo == null) return;
      final vm = ref.read(rideRequestViewModelProvider.notifier);
      vm.seedMoveRenewal(
        pickup: ResolvedPassengerLocation(
          lat: ride.pickup.lat,
          lng: ride.pickup.lng,
          address: ride.pickup.address,
          source: PassengerLocationSource.place,
        ),
        destination: ResolvedPassengerLocation(
          lat: ride.destination.lat,
          lng: ride.destination.lng,
          address: ride.destination.address,
          source: PassengerLocationSource.place,
        ),
        cargo: CargoDraft.fromApiMap(cargo),
        categoryId: ride.category,
        citySlug: ride.city,
      );
      // Reflect the prefilled addresses in the text fields.
      _pickupController.text = ride.pickup.address ?? '';
      _destinationController.text = ride.destination.address ?? '';
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not load the previous request details.'),
          ),
        );
      }
    }
  }

  /// The next endpoint that still needs a point — pickup first.
  static LocationField? _nextNeededField(RideRequestUiState s) {
    if (!s.hasConfirmedPickup && s.proposedPickup == null) {
      return LocationField.pickup;
    }
    if (!s.hasConfirmedDestination && s.proposedDestination == null) {
      return LocationField.destination;
    }
    return null;
  }

  /// Opens the full-screen center-pin picker. [field] selects the endpoint
  /// (defaults to the next still-needed one); its confirmed/proposed point
  /// pre-centers the camera and prefills the picker's search field.
  void _openCenterPinPicker([
    LocationField? field,
    ResolvedPassengerLocation? initial,
  ]) {
    final state = ref.read(rideRequestViewModelProvider);
    final target = field ?? _nextNeededField(state) ?? LocationField.pickup;
    initial ??= target == LocationField.pickup
        ? (state.confirmedPickup ?? state.proposedPickup)
        : (state.confirmedDestination ?? state.proposedDestination);
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CenterPinMapPickerPage(
          field: target,
          initialLocation: initial,
        ),
      ),
    );
  }

  /// "Change" on a confirmed endpoint — immediately unconfirms it and
  /// reopens location editing in the center-pin picker: the picker starts
  /// centered on the endpoint's current point and the search field carries
  /// its address. The form's search text is prefilled too, so canceling
  /// the picker leaves an honest editable state — never a stale "confirmed"
  /// badge on a point the user intended to change. The other endpoint is
  /// never touched.
  void _beginEndpointEdit(LocationField field) {
    final state = ref.read(rideRequestViewModelProvider);
    final vm = ref.read(rideRequestViewModelProvider.notifier);
    final isPickup = field == LocationField.pickup;
    final location =
        isPickup ? state.confirmedPickup : state.confirmedDestination;
    if (location == null) return;
    final address = (location.address ?? '').trim().isNotEmpty
        ? location.address!
        : location.displayLabel;
    final controller = isPickup ? _pickupController : _destinationController;
    controller.value = TextEditingValue(
      text: address,
      selection: TextSelection.collapsed(offset: address.length),
    );
    if (isPickup) {
      vm.setPickupText(address);
    } else {
      vm.setDestinationText(address);
    }
    _openCenterPinPicker(field, location);
  }

  void _resetForm(RideRequestViewModel vm) {
    _pickupController.clear();
    _destinationController.clear();
    // Fresh VM instance (autoDispose provider) — then re-seed the logistics
    // service and the menu-selected vehicle.
    ref.invalidate(rideRequestViewModelProvider);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final fresh = ref.read(rideRequestViewModelProvider.notifier);
      fresh.seedServiceType('move');
      fresh.seedCategory(widget.initialCategoryId);
    });
  }

  /// Pickup editing block — search field + helpers + suggestions/proposal.
  /// Rendered below the map normally; moved ABOVE the map while the
  /// endpoint is being re-edited via its confirmed row's "Change".
  List<Widget> _pickupEditingChildren(
    RideRequestUiState state,
    RideRequestViewModel vm,
    PassengerPlacesUiState placesState,
  ) {
    return [
      OraTextField(
        controller: _pickupController,
        label: 'Pickup',
        hint: 'Search pickup place',
        textInputAction: TextInputAction.next,
        textCapitalization: TextCapitalization.words,
        prefixIcon: Icons.radio_button_checked,
        onChanged: vm.setPickupText,
      ),
      const SizedBox(height: OraSpacing.xs),
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: state.pickupBusy ? null : vm.useCurrentLocationForPickup,
          icon: const Icon(Icons.my_location, size: 18),
          label: const Text('Use current location'),
        ),
      ),
      if (state.pickupBusy)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: OraSpacing.xs),
          child: LinearProgressIndicator(minHeight: 2),
        ),
      if (state.pickupLookupError != null)
        Padding(
          padding: const EdgeInsets.only(bottom: OraSpacing.xs),
          child: Text(
            state.pickupLookupError!,
            style: OraTypography.caption(OraColors.danger),
          ),
        ),
      ...state.pickupSuggestions.map(
        (s) => OraListRow(
          title: s.primaryText,
          subtitle: s.secondaryText,
          leading: const Icon(
            Icons.place_outlined,
            color: OraColors.tealBright,
            size: 20,
          ),
          onTap: () => vm.selectPlaceSuggestion(
            field: LocationField.pickup,
            suggestion: s,
          ),
          showDivider: true,
        ),
      ),
      if (!state.hasPickupText &&
          state.proposedPickup == null &&
          !state.hasConfirmedPickup &&
          !state.pickupBusy) ...[
        SavedPlacesSection(
          places: placesState.places,
          onSelect: (p) => vm.applySavedPlace(
            field: LocationField.pickup,
            place: p,
          ),
          onManage: (_) {},
        ),
        OraListRow(
          title: 'Set pickup on map',
          subtitle: 'Tap the map to drop the pickup pin',
          leading: const Icon(
            Icons.edit_location_alt_outlined,
            color: OraColors.tealBright,
            size: 20,
          ),
          onTap: () => _openCenterPinPicker(LocationField.pickup),
          showDivider: false,
        ),
      ],
      if (state.proposedPickup != null && !state.hasConfirmedPickup)
        ProposalCard(
          title: 'Confirm pickup',
          location: state.proposedPickup!,
          onConfirm: vm.confirmPickup,
          nameUnresolved: state.pickupNameUnresolved,
          onRetryName: vm.retryPickupNameLookup,
          onAdjustOnMap: () => _openCenterPinPicker(LocationField.pickup),
        ),
    ];
  }

  /// Drop-off editing block — same contract as [_pickupEditingChildren].
  List<Widget> _destinationEditingChildren(
    RideRequestUiState state,
    RideRequestViewModel vm,
    PassengerPlacesUiState placesState,
  ) {
    return [
      OraTextField(
        controller: _destinationController,
        label: 'Drop-off',
        hint: 'Search drop-off place',
        textInputAction: TextInputAction.done,
        textCapitalization: TextCapitalization.words,
        prefixIcon: Icons.location_on_outlined,
        onChanged: vm.setDestinationText,
      ),
      if (state.destinationBusy)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: OraSpacing.xs),
          child: LinearProgressIndicator(minHeight: 2),
        ),
      if (state.destinationLookupError != null)
        Padding(
          padding: const EdgeInsets.only(
            top: OraSpacing.xs,
            bottom: OraSpacing.xs,
          ),
          child: Text(
            state.destinationLookupError!,
            style: OraTypography.caption(OraColors.danger),
          ),
        ),
      ...state.destinationSuggestions.map(
        (s) => OraListRow(
          title: s.primaryText,
          subtitle: s.secondaryText,
          leading: const Icon(
            Icons.flag_outlined,
            color: OraColors.primary,
            size: 20,
          ),
          onTap: () => vm.selectPlaceSuggestion(
            field: LocationField.destination,
            suggestion: s,
          ),
          showDivider: true,
        ),
      ),
      if (!state.hasDestinationText &&
          state.proposedDestination == null &&
          !state.hasConfirmedDestination &&
          !state.destinationBusy) ...[
        SavedPlacesSection(
          places: placesState.places,
          onSelect: (p) => vm.applySavedPlace(
            field: LocationField.destination,
            place: p,
          ),
          onManage: (_) {},
        ),
        RecentDestinationsSection(
          recents: placesState.recents,
          onSelect: vm.applyRecentDestination,
        ),
        OraListRow(
          title: 'Set drop-off on map',
          subtitle: 'Tap the map to drop the drop-off pin',
          leading: const Icon(
            Icons.edit_location_alt_outlined,
            color: OraColors.tealBright,
            size: 20,
          ),
          onTap: () => _openCenterPinPicker(LocationField.destination),
          showDivider: false,
        ),
      ],
      if (state.proposedDestination != null && !state.hasConfirmedDestination)
        ProposalCard(
          title: 'Confirm drop-off',
          location: state.proposedDestination!,
          onConfirm: vm.confirmDestination,
          nameUnresolved: state.destinationNameUnresolved,
          onRetryName: vm.retryDestinationNameLookup,
          onAdjustOnMap: () => _openCenterPinPicker(LocationField.destination),
        ),
    ];
  }

  Widget _buildLocationSection(
    RideRequestUiState state,
    RideRequestViewModel vm,
    PassengerPlacesUiState placesState,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Inline preview strip — the expand control opens the center-pin
        // picker for the next needed endpoint. The shared widget's compact
        // chrome button is hidden (onExpand: null) and replaced by a
        // logistics-owned 48dp button pinned fully inside the clip rect —
        // never clipped and a comfortable touch target. The built-in
        // right-side control column (~148dp) cannot fit this 140dp strip —
        // its top buttons clipped into a stray semicircle and overlapped
        // the expand button — so it is hidden here; it remains on the
        // full-screen map.
        ClipRRect(
          borderRadius: BorderRadius.circular(OraRadius.md),
          child: Stack(
            children: [
              RideMapPreview(
                model: RideMapPreviewModel.fromRideRequest(
                  confirmedPickup: state.confirmedPickup,
                  confirmedDestination: state.confirmedDestination,
                  proposedPickup: state.proposedPickup,
                  proposedDestination: state.proposedDestination,
                  pricingStatus: state.pricingStatus,
                  pricingEstimate: state.pricingEstimate,
                  hasUsablePricing: state.hasUsablePricing,
                ),
                height: 140,
                showMapControls: false,
              ),
              Positioned(
                top: OraSpacing.xs,
                right: OraSpacing.xs,
                child:
                    _ExpandMapButton(onTap: () => _openCenterPinPicker()),
              ),
            ],
          ),
        ),
        const SizedBox(height: OraSpacing.sm),

        // Confirmed selections — always visible with full addresses so the
        // sender never loses track of what is actually booked.
        if (state.hasConfirmedPickup)
          _ConfirmedLocationRow(
            label: 'Pickup',
            location: state.confirmedPickup!,
            icon: Icons.radio_button_checked,
            iconColor: OraColors.tealBright,
            onChange: () => _beginEndpointEdit(LocationField.pickup),
          ),
        if (state.hasConfirmedDestination)
          _ConfirmedLocationRow(
            label: 'Drop-off',
            location: state.confirmedDestination!,
            icon: Icons.location_on_outlined,
            iconColor: OraColors.primary,
            onChange: () => _beginEndpointEdit(LocationField.destination),
          ),

        ..._pickupEditingChildren(state, vm, placesState),
        const SizedBox(height: OraSpacing.sm),
        ..._destinationEditingChildren(state, vm, placesState),
      ],
    );
  }
}

/// Cream section card matching the approved mockup — bold orange-accent
/// title, muted subtitle, content body.
class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.title,
    required this.subtitle,
    required this.child,
  });

  final String title;
  final String subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: OraTypography.title(OraColors.textPrimary)),
          const SizedBox(height: OraSpacing.xxs),
          Text(subtitle, style: OraTypography.caption(OraColors.textMuted)),
          const SizedBox(height: OraSpacing.md),
          child,
        ],
      ),
    );
  }
}

/// E. Delivery-time preference — relative chips plus a custom date→time
/// picker flow. Validation mirrors the server: custom must be future-dated.
class _DeliveryTimeSection extends StatelessWidget {
  const _DeliveryTimeSection({required this.cargo, required this.onChanged});

  final CargoDraft cargo;
  final ValueChanged<CargoDraft> onChanged;

  Future<void> _pickCustom(BuildContext context) async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now.add(const Duration(hours: 2)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 30)),
    );
    if (date == null || !context.mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 2))),
    );
    if (time == null) return;
    final at = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    onChanged(
      cargo.copyWith(deliveryTimePreference: 'custom', customDeliveryAt: at),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isCustomPast = cargo.deliveryTimePreference == 'custom' &&
        cargo.customDeliveryAt != null &&
        !cargo.customDeliveryAt!.isAfter(DateTime.now());
    return _SectionCard(
      title: 'Cargo pickup time',
      subtitle: 'When should the driver partner pick up the cargo?',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final pref in const [
                'asap',
                'within_6h',
                'within_12h',
                'within_24h',
              ])
                OraChip(
                  label: cargoDeliveryTimeLabel(pref),
                  leading: const Icon(
                    Icons.schedule_outlined,
                    size: 16,
                    color: OraColors.textSecondary,
                  ),
                  selected: cargo.deliveryTimePreference == pref,
                  onTap: () => onChanged(
                    cargo.copyWith(
                      deliveryTimePreference: pref,
                      clearCustomDeliveryAt: true,
                    ),
                  ),
                ),
              OraChip(
                label: cargo.customDeliveryAt != null &&
                        cargo.deliveryTimePreference == 'custom'
                    ? 'Custom: ${_formatCustom(cargo.customDeliveryAt!)}'
                    : cargoDeliveryTimeLabel('custom'),
                leading: const Icon(
                  Icons.event_outlined,
                  size: 16,
                  color: OraColors.textSecondary,
                ),
                selected: cargo.deliveryTimePreference == 'custom',
                onTap: () => _pickCustom(context),
              ),
            ],
          ),
          if (cargo.deliveryTimePreference == 'custom' &&
              cargo.customDeliveryAt == null)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xs),
              child: Text(
                'Tap Custom to pick the cargo pickup date, then the time.',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ),
          if (isCustomPast)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xs),
              child: Text(
                'Custom cargo pickup time must be in the future.',
                style: OraTypography.caption(OraColors.danger),
              ),
            ),
        ],
      ),
    );
  }

  static String _formatCustom(DateTime at) {
    final d = at.day.toString().padLeft(2, '0');
    final m = at.month.toString().padLeft(2, '0');
    final h = at.hour.toString().padLeft(2, '0');
    final min = at.minute.toString().padLeft(2, '0');
    return '$d/$m $h:$min';
  }
}

/// H. Cargo photos — camera or gallery, compressed to bounded JPEG data
/// URLs via the shared marketplace codec. Partners examine these in the
/// offer sheet.
class _CargoPhotosSection extends StatelessWidget {
  const _CargoPhotosSection({required this.cargo, required this.onChanged});

  final CargoDraft cargo;
  final ValueChanged<CargoDraft> onChanged;

  /// Server total budget is 600k chars — keep a client margin so a
  /// validation error never reaches the user at submit time.
  static const _clientTotalBudget = 560000;

  int get _totalChars =>
      cargo.photoDataUrls.fold(0, (sum, p) => sum + p.length);

  Future<void> _pick(BuildContext context, ImageSource source) async {
    if (cargo.photoDataUrls.length >= kCargoMaxPhotos) return;
    XFile? file;
    try {
      file = await ImagePicker().pickImage(
        source: source,
        maxWidth: 1280,
        imageQuality: 80,
      );
    } catch (_) {
      file = null;
    }
    if (file == null || !context.mounted) return;
    try {
      final dataUrl = await encodeListingPhoto(file);
      if (_totalChars + dataUrl.length > _clientTotalBudget) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Photo size limit reached — remove a photo first.',
              ),
            ),
          );
        }
        return;
      }
      onChanged(
        cargo.copyWith(
          photoDataUrls: [...cargo.photoDataUrls, dataUrl],
        ),
      );
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not use that photo.')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SectionCard(
      title: 'Cargo photos',
      subtitle: 'Add up to $kCargoMaxPhotos photos so the partner can examine '
          'the cargo before offering.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: OraSpacing.sm,
            runSpacing: OraSpacing.sm,
            children: [
              for (var i = 0; i < cargo.photoDataUrls.length; i++)
                _PhotoThumb(
                  dataUrl: cargo.photoDataUrls[i],
                  onRemove: () {
                    final next = [...cargo.photoDataUrls]..removeAt(i);
                    onChanged(cargo.copyWith(photoDataUrls: next));
                  },
                ),
              if (cargo.photoDataUrls.length < kCargoMaxPhotos) ...[
                _PhotoAddTile(
                  icon: Icons.photo_camera_outlined,
                  label: 'Camera',
                  onTap: () => _pick(context, ImageSource.camera),
                ),
                _PhotoAddTile(
                  icon: Icons.photo_library_outlined,
                  label: 'Upload',
                  onTap: () => _pick(context, ImageSource.gallery),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _PhotoThumb extends StatelessWidget {
  const _PhotoThumb({required this.dataUrl, required this.onRemove});

  final String dataUrl;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final bytes = Uri.parse(dataUrl).data?.contentAsBytes();
    return Stack(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(OraRadius.sm),
          child: bytes != null
              ? Image.memory(
                  bytes,
                  width: 76,
                  height: 76,
                  fit: BoxFit.cover,
                )
              : Container(
                  width: 76,
                  height: 76,
                  color: OraColors.primaryMuted,
                ),
        ),
        Positioned(
          top: 2,
          right: 2,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              decoration: const BoxDecoration(
                color: OraColors.danger,
                shape: BoxShape.circle,
              ),
              padding: const EdgeInsets.all(2),
              child: const Icon(Icons.close, size: 14, color: Colors.white),
            ),
          ),
        ),
      ],
    );
  }
}

class _PhotoAddTile extends StatelessWidget {
  const _PhotoAddTile({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(OraRadius.sm),
      child: Container(
        width: 76,
        height: 76,
        decoration: BoxDecoration(
          color: OraColors.canvas,
          borderRadius: BorderRadius.circular(OraRadius.sm),
          border: Border.all(color: OraColors.border),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 22, color: OraColors.primary),
            const SizedBox(height: 2),
            Text(label, style: OraTypography.caption(OraColors.textSecondary)),
          ],
        ),
      ),
    );
  }
}

/// Review pane — summary + pricing/offer before the final submit. Uses the
/// shared pricing widgets extracted from the composer.
class _LogisticsReviewPane extends StatelessWidget {
  const _LogisticsReviewPane({
    required this.state,
    required this.vehicleName,
    required this.canSubmit,
    required this.onSubmit,
    required this.onRetryPricing,
    required this.onOfferDraftChanged,
    required this.onEditLocations,
  });

  final RideRequestUiState state;

  /// Display name of the selected merged Vehicle-type option (internal
  /// class or external catalogue group); falls back to the category name.
  final String? vehicleName;
  final bool canSubmit;
  final VoidCallback onSubmit;
  final VoidCallback onRetryPricing;
  final ValueChanged<String> onOfferDraftChanged;
  final VoidCallback onEditLocations;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: EdgeInsets.fromLTRB(
              OraSpacing.md,
              OraSpacing.sm,
              OraSpacing.md,
              OraSpacing.lg + bottomInset,
            ),
            children: [
        CargoSummaryCard(state: state),
        const SizedBox(height: OraSpacing.md),
        OraCard(
          padding: const EdgeInsets.all(OraSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Route', style: OraTypography.title(OraColors.textPrimary)),
              const SizedBox(height: OraSpacing.xs),
              OraListRow(
                title: state.confirmedPickup?.displayName ?? 'Pickup',
                subtitle: state.confirmedPickup?.address,
                leading: const Icon(
                  Icons.radio_button_checked,
                  color: OraColors.tealBright,
                  size: 20,
                ),
                onTap: onEditLocations,
                showDivider: true,
              ),
              OraListRow(
                title: state.confirmedDestination?.displayName ?? 'Drop-off',
                subtitle: state.confirmedDestination?.address,
                leading: const Icon(
                  Icons.location_on_outlined,
                  color: OraColors.primary,
                  size: 20,
                ),
                onTap: onEditLocations,
                showDivider: false,
              ),
              Padding(
                padding: const EdgeInsets.only(top: OraSpacing.xs),
                child: Text(
                  'Vehicle: ${vehicleName ?? state.selectedCategory.name}',
                  style: OraTypography.body(OraColors.textSecondary),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: OraSpacing.md),
        PricingCard(
          state: state,
          onRetry: onRetryPricing,
          onOfferDraftChanged: onOfferDraftChanged,
        ),
            ],
          ),
        ),
        // Fixed bottom action — mirrors the form footer; never scrolls away.
        Container(
          decoration: const BoxDecoration(
            color: OraColors.surfaceElevated,
            border: Border(top: BorderSide(color: OraColors.border)),
          ),
          padding: EdgeInsets.fromLTRB(
            OraSpacing.md,
            OraSpacing.sm,
            OraSpacing.md,
            OraSpacing.sm + MediaQuery.viewPaddingOf(context).bottom,
          ),
          child: OraButton(
            label: 'Request ${vehicleName ?? state.selectedCategory.name}',
            leadingIcon: Icons.check_circle_outline,
            onPressed: onSubmit,
          ),
        ),
      ],
    );
  }
}

/// Always-visible summary of a confirmed pickup/drop-off — name plus full
/// address, with a change affordance. Fixes the "blank selection" problem:
/// previously the only evidence was a pin on the collapsed map.
class _ConfirmedLocationRow extends StatelessWidget {
  const _ConfirmedLocationRow({
    required this.label,
    required this.location,
    required this.icon,
    required this.iconColor,
    required this.onChange,
  });

  final String label;
  final ResolvedPassengerLocation location;
  final IconData icon;
  final Color iconColor;
  final VoidCallback onChange;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: OraSpacing.sm),
      child: Container(
        decoration: BoxDecoration(
          color: OraColors.surfaceElevated,
          borderRadius: BorderRadius.circular(OraRadius.md),
          border: Border.all(color: OraColors.border),
        ),
        padding: const EdgeInsets.all(OraSpacing.sm),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 20, color: iconColor),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$label · confirmed',
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                  Text(
                    (location.displayName ?? '').isNotEmpty
                        ? location.displayName!
                        : 'Pinned location',
                    style: OraTypography.body(OraColors.textPrimary)
                        .copyWith(fontWeight: FontWeight.w700),
                  ),
                  if ((location.address ?? '').trim().isNotEmpty)
                    Text(
                      location.address!,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                ],
              ),
            ),
            TextButton(onPressed: onChange, child: const Text('Change')),
          ],
        ),
      ),
    );
  }
}

/// Vehicle class selector row — full-width, icon + name + blurb, so every
/// supported backend category is visibly present (no ambiguous tiny chips).
/// Ora Move — vehicle choice is primary on the Logistics screen, so the
/// form's Vehicle-type rows are display-only (no tap target).
class _VehicleOptionRow extends StatelessWidget {
  const _VehicleOptionRow({required this.option, required this.selected});

  final RideCategoryOption option;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: OraSpacing.xs),
      child: Material(
        color: selected
            ? OraColors.primary.withValues(alpha: 0.12)
            : OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.md),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(OraRadius.md),
            border: Border.all(
              color: selected ? OraColors.primary : OraColors.border,
              width: selected ? 1.6 : 1,
            ),
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: OraSpacing.sm,
            vertical: OraSpacing.sm,
          ),
          child: Row(
            children: [
              Icon(
                option.icon,
                size: 24,
                color: selected ? OraColors.primary : OraColors.textSecondary,
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      option.name,
                      style: OraTypography.body(OraColors.textPrimary)
                          .copyWith(fontWeight: FontWeight.w700),
                    ),
                    Text(
                      option.blurb,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
              if (selected)
                const Icon(Icons.check_circle, color: OraColors.primary, size: 20),
            ],
          ),
        ),
      ),
    );
  }
}

/// Logistics-owned expand control for the inline map strip — pinned inside
/// the map's clip rect at top:8/right:8 so the full circle is always visible
/// (the shared chrome button is 44dp and could graze the rounded corner).
/// Sized to the 48dp minimum touch target with a clear expand glyph.
class _ExpandMapButton extends StatelessWidget {
  const _ExpandMapButton({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: OraColors.surface,
      shape: const CircleBorder(),
      elevation: 3,
      shadowColor: OraColors.shadow,
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: const SizedBox(
          width: 48,
          height: 48,
          child: Icon(
            Icons.open_in_full_rounded,
            size: 22,
            color: OraColors.textPrimary,
          ),
        ),
      ),
    );
  }
}
