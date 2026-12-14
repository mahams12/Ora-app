/// Center-pin location picker — Google Maps style.
///
/// One branded pin stays fixed at the exact CENTER of the visible map
/// area; the user pans the map underneath it (no tap-to-place). When
/// camera movement settles (onCameraIdle, debounced), the coordinates
/// beneath the pin are reverse-geocoded and the top search field plus the
/// bottom panel update. The search field also accepts manual input —
/// picking a suggestion animates the camera under the pin. Confirm writes
/// the resolved point to the armed endpoint via
/// [RideRequestViewModel.confirmPickedLocation], so the usual
/// confirmed → pricing pipeline is preserved.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import 'package:uuid/uuid.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/widgets.dart';
import '../../../../maps/preview/map_preview_camera_policy.dart';
import '../../../../maps/preview/map_preview_config.dart';
import '../../../../maps/preview/map_preview_style_loader.dart';
import '../../../../ride/domain/models/resolved_passenger_location.dart';
import '../../../../ride/domain/ports/place_search_port.dart';
import '../../../../ride/presentation/view_models/ride_request_view_model.dart';

class CenterPinMapPickerPage extends ConsumerStatefulWidget {
  const CenterPinMapPickerPage({
    super.key,
    required this.field,
    this.initialLocation,
  });

  /// Endpoint being picked — pickup or destination.
  final LocationField field;

  /// Existing selection to center on (confirmed/proposed) — the camera and
  /// the search field start here; null for a fresh pick.
  final ResolvedPassengerLocation? initialLocation;

  @override
  ConsumerState<CenterPinMapPickerPage> createState() =>
      _CenterPinMapPickerPageState();
}

class _CenterPinMapPickerPageState
    extends ConsumerState<CenterPinMapPickerPage> {
  static const double _pickerZoom = 15;
  static const Duration _searchDebounce = Duration(milliseconds: 350);

  /// Short post-idle coalescing — MapLibre can emit idle more than once
  /// per gesture; geocoding never fires mid-gesture.
  static const Duration _settleDebounce = Duration(milliseconds: 200);
  static const double _pinSize = 48;

  MapLibreMapController? _controller;
  String? _styleJson;
  String? _styleError;
  LatLng? _lastCameraTarget;

  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocus = FocusNode();
  Timer? _searchDebounceTimer;
  Timer? _settleTimer;
  String _sessionToken = const Uuid().v4();
  List<PlaceSuggestion> _suggestions = const [];

  /// Point resolved under the pin — authoritative for Confirm.
  ResolvedPassengerLocation? _picked;
  bool _moving = false;
  bool _resolving = false;
  bool _searchBusy = false;
  String? _geoError;
  int _geoGen = 0;
  int _searchGen = 0;
  bool _initialResolveDone = false;

  bool get _isPickup => widget.field == LocationField.pickup;
  String get _fieldTitle => _isPickup ? 'Pickup' : 'Drop-off';
  PlaceSearchPort get _placeSearch => ref.read(placeSearchPortProvider);

  @override
  void initState() {
    super.initState();
    final initial = widget.initialLocation;
    if (initial != null) {
      _picked = initial;
      _searchController.text = initial.displayLabel;
    }
    _searchFocus.addListener(() => setState(() {}));
    _prepareStyle();
  }

  @override
  void dispose() {
    _searchDebounceTimer?.cancel();
    _settleTimer?.cancel();
    _searchFocus.dispose();
    _searchController.dispose();
    _controller = null;
    super.dispose();
  }

  Future<void> _prepareStyle() async {
    final result = await MapPreviewStyleLoader.load();
    if (!mounted) return;
    setState(() {
      if (result.isOk) {
        _styleJson = result.styleJson;
        _styleError = null;
      } else {
        _styleJson = null;
        _styleError = result.errorMessage;
      }
    });
  }

  Future<void> _onMapCreated(MapLibreMapController controller) async {
    _controller = controller;
    try {
      await controller.setCustomHeaders(
        {HttpHeaders.userAgentHeader: MapPreviewConfig.mapTilerUserAgent},
        const [r'https://api\.maptiler\.com/.*'],
      );
    } catch (_) {
      // Soft — global setHttpHeaders from the style loader still applies.
    }
  }

  Future<void> _onStyleLoaded() async {
    if (_initialResolveDone) return;
    _initialResolveDone = true;
    // The resting camera is already a settle state — resolve what's under
    // the pin so the panel/search field start filled even without a drag.
    final target = _controller?.cameraPosition?.target;
    if (target != null) {
      unawaited(_resolveCenter(target.latitude, target.longitude));
    }
  }

  CameraPosition _initialCamera() {
    final initial = widget.initialLocation;
    if (initial != null && initial.hasValidCoordinates) {
      return CameraPosition(
        target: LatLng(initial.lat, initial.lng),
        zoom: _pickerZoom,
        tilt: MapPreviewConfig.flatTilt,
      );
    }
    return MapPreviewCameraPolicy.idleCamera;
  }

  void _onCameraMove(CameraPosition position) {
    _lastCameraTarget = position.target;
    if (!_moving) setState(() => _moving = true);
  }

  void _onCameraIdle() {
    _settleTimer?.cancel();
    _settleTimer = Timer(_settleDebounce, _resolveAtCenter);
  }

  Future<void> _resolveAtCenter() async {
    final target = _lastCameraTarget ?? _controller?.cameraPosition?.target;
    if (target == null) return;
    await _resolveCenter(target.latitude, target.longitude);
  }

  /// Reverse-geocode the pinned point. Generation-guarded so a stale
  /// response can never overwrite a newer camera position.
  Future<void> _resolveCenter(double lat, double lng) async {
    final gen = ++_geoGen;
    if (mounted) {
      setState(() {
        _moving = false;
        _resolving = true;
        _geoError = null;
      });
    }
    try {
      final named = await _placeSearch.reverseGeocode(lat: lat, lng: lng);
      if (!mounted || gen != _geoGen) return;
      final label = named.address?.trim();
      final loc = ResolvedPassengerLocation(
        lat: lat,
        lng: lng,
        address: (label != null &&
                label.isNotEmpty &&
                label.toLowerCase() != 'current location')
            ? label
            : null,
        placeId: named.placeId,
        source: PassengerLocationSource.mapPin,
      );
      setState(() {
        _picked = loc;
        _resolving = false;
        _geoError = null;
        if (!_searchFocus.hasFocus) _setSearchText(loc.displayLabel);
      });
    } catch (error) {
      if (kDebugMode) {
        debugPrint('center-pin reverseGeocode failed: $error');
      }
      if (!mounted || gen != _geoGen) return;
      setState(() {
        _resolving = false;
        _geoError = 'Could not resolve this address.';
        // Coordinates remain authoritative — Confirm stays available.
        _picked = ResolvedPassengerLocation(
          lat: lat,
          lng: lng,
          source: PassengerLocationSource.mapPin,
        );
      });
    }
  }

  void _setSearchText(String value) {
    _searchController.value = TextEditingValue(
      text: value,
      selection: TextSelection.collapsed(offset: value.length),
    );
  }

  void _onSearchChanged(String value) {
    _searchDebounceTimer?.cancel();
    final gen = ++_searchGen;
    final query = value.trim();
    if (query.length < 2) {
      setState(() => _suggestions = const []);
      return;
    }
    _searchDebounceTimer = Timer(_searchDebounce, () async {
      try {
        final results = await _placeSearch.autocomplete(
          query: query,
          sessionToken: _sessionToken,
        );
        if (!mounted || gen != _searchGen) return;
        setState(() => _suggestions = results);
      } catch (_) {
        if (!mounted || gen != _searchGen) return;
        setState(() => _suggestions = const []);
      }
    });
  }

  Future<void> _selectSuggestion(PlaceSuggestion suggestion) async {
    final gen = ++_searchGen;
    _searchDebounceTimer?.cancel();
    _searchFocus.unfocus();
    setState(() {
      _suggestions = const [];
      _searchBusy = true;
      _setSearchText(suggestion.displayText);
    });
    try {
      final loc = await _placeSearch.resolvePlace(
        placeId: suggestion.placeId,
        sessionToken: _sessionToken,
      );
      if (!mounted || gen != _searchGen) return;
      // New session after a successful details call (Places practice).
      _sessionToken = const Uuid().v4();
      _setSearchText(loc.displayLabel);
      // Animate the map under the fixed pin — settle resolves the address.
      await _controller?.animateCamera(
        CameraUpdate.newLatLngZoom(LatLng(loc.lat, loc.lng), _pickerZoom),
      );
    } catch (_) {
      if (!mounted || gen != _searchGen) return;
      setState(() => _geoError = 'Could not load that place. Try again.');
    } finally {
      if (mounted && gen == _searchGen) {
        setState(() => _searchBusy = false);
      }
    }
  }

  void _confirm() {
    final loc = _picked;
    if (loc == null || !loc.hasValidCoordinates) return;
    ref
        .read(rideRequestViewModelProvider.notifier)
        .confirmPickedLocation(field: widget.field, location: loc);
    Navigator.of(context).maybePop();
  }

  @override
  Widget build(BuildContext context) {
    final busy = _moving || _resolving || _searchBusy;
    return Scaffold(
      backgroundColor: OraColors.canvas,
      body: SafeArea(
        child: Column(
          children: [
            _buildTopBar(),
            Expanded(
              child: Stack(
                children: [
                  _buildMapArea(),
                  if (busy)
                    Positioned(
                      top: OraSpacing.xs,
                      left: 0,
                      right: 0,
                      child: Center(child: _busyChip()),
                    ),
                  // The pin — screen-fixed at the exact center of the map
                  // area; the map pans underneath it. The balancing spacer
                  // makes the pin's bottom tip sit on the center point.
                  Center(
                    child: IgnorePointer(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Image.asset(
                            _isPickup
                                ? MapPreviewConfig.pickupMarkerAsset
                                : MapPreviewConfig.destinationMarkerAsset,
                            width: _pinSize,
                            height: _pinSize,
                          ),
                          const SizedBox(height: _pinSize),
                        ],
                      ),
                    ),
                  ),
                  if (_searchFocus.hasFocus && _suggestions.isNotEmpty)
                    Positioned(
                      top: OraSpacing.xs,
                      left: OraSpacing.md,
                      right: OraSpacing.md,
                      child: _buildSuggestions(),
                    ),
                ],
              ),
            ),
            _buildBottomPanel(),
          ],
        ),
      ),
    );
  }

  Widget _buildTopBar() {
    return Container(
      color: OraColors.canvas,
      padding: const EdgeInsets.fromLTRB(
        OraSpacing.xs,
        OraSpacing.xs,
        OraSpacing.md,
        OraSpacing.xs,
      ),
      child: Row(
        children: [
          IconButton(
            icon: const Icon(Icons.arrow_back, color: OraColors.textPrimary),
            tooltip: 'Back',
            onPressed: () => Navigator.of(context).maybePop(),
          ),
          Expanded(
            child: Container(
              decoration: BoxDecoration(
                color: OraColors.surfaceElevated,
                borderRadius: BorderRadius.circular(OraRadius.md),
                border: Border.all(color: OraColors.border),
              ),
              child: TextField(
                controller: _searchController,
                focusNode: _searchFocus,
                textInputAction: TextInputAction.search,
                textCapitalization: TextCapitalization.words,
                style: OraTypography.body(OraColors.textPrimary),
                decoration: InputDecoration(
                  hintText: 'Search $_fieldTitle address',
                  hintStyle: OraTypography.body(OraColors.textMuted),
                  prefixIcon: Icon(
                    _isPickup
                        ? Icons.radio_button_checked
                        : Icons.location_on_outlined,
                    size: 20,
                    color: _isPickup ? OraColors.tealBright : OraColors.primary,
                  ),
                  suffixIcon: _searchBusy
                      ? const Padding(
                          padding: EdgeInsets.all(12),
                          child: SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        )
                      : (_searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close, size: 20),
                              tooltip: 'Clear',
                              onPressed: () {
                                _setSearchText('');
                                setState(() => _suggestions = const []);
                              },
                            )
                          : null),
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.sm,
                    vertical: OraSpacing.sm,
                  ),
                ),
                onChanged: _onSearchChanged,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMapArea() {
    final style = _styleJson;
    if (style == null) {
      return DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              OraColors.background,
              OraColors.surfaceElevated,
            ],
          ),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.map_outlined,
                color: OraColors.info.withValues(alpha: 0.9),
                size: 28,
              ),
              const SizedBox(height: OraSpacing.xs),
              Text(
                _styleError ?? 'Loading map…',
                textAlign: TextAlign.center,
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ],
          ),
        ),
      );
    }
    return MapLibreMap(
      styleString: style,
      initialCameraPosition: _initialCamera(),
      onMapCreated: _onMapCreated,
      onStyleLoadedCallback: _onStyleLoaded,
      onCameraMove: _onCameraMove,
      onCameraIdle: _onCameraIdle,
      compassEnabled: false,
      rotateGesturesEnabled: true,
      scrollGesturesEnabled: true,
      zoomGesturesEnabled: true,
      tiltGesturesEnabled: false,
      logoEnabled: false,
      attributionButtonPosition: AttributionButtonPosition.bottomLeft,
      foregroundLoadColor: OraColors.navy,
      trackCameraPosition: true,
    );
  }

  Widget _busyChip() {
    return IgnorePointer(
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: OraSpacing.sm,
          vertical: OraSpacing.xxs,
        ),
        decoration: BoxDecoration(
          color: OraColors.surfaceElevated.withValues(alpha: 0.94),
          borderRadius: BorderRadius.circular(OraRadius.pill),
          border: Border.all(
            color: OraColors.tealBright.withValues(alpha: 0.5),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            const SizedBox(width: OraSpacing.xs),
            Text(
              'Finding location…',
              style: OraTypography.caption(OraColors.textPrimary),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSuggestions() {
    return Material(
      color: OraColors.surfaceElevated,
      elevation: 4,
      borderRadius: BorderRadius.circular(OraRadius.md),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 260),
        child: ListView.separated(
          shrinkWrap: true,
          padding: EdgeInsets.zero,
          itemCount: _suggestions.length,
          separatorBuilder: (_, __) => const Divider(height: 1),
          itemBuilder: (context, i) {
            final s = _suggestions[i];
            return ListTile(
              dense: true,
              leading: Icon(
                _isPickup ? Icons.place_outlined : Icons.flag_outlined,
                color: _isPickup ? OraColors.tealBright : OraColors.primary,
                size: 20,
              ),
              title: Text(
                s.primaryText,
                style: OraTypography.body(OraColors.textPrimary),
              ),
              subtitle: s.secondaryText == null
                  ? null
                  : Text(
                      s.secondaryText!,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
              onTap: () => unawaited(_selectSuggestion(s)),
            );
          },
        ),
      ),
    );
  }

  Widget _buildBottomPanel() {
    final picked = _picked;
    final canConfirm =
        picked != null && picked.hasValidCoordinates && !_resolving;
    return Container(
      decoration: const BoxDecoration(
        color: OraColors.surfaceElevated,
        border: Border(top: BorderSide(color: OraColors.border)),
      ),
      padding: EdgeInsets.fromLTRB(
        OraSpacing.md,
        OraSpacing.sm,
        OraSpacing.md,
        OraSpacing.md + MediaQuery.viewPaddingOf(context).bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$_fieldTitle location',
            style: OraTypography.caption(OraColors.textMuted),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                _isPickup
                    ? Icons.radio_button_checked
                    : Icons.location_on_outlined,
                size: 20,
                color: _isPickup ? OraColors.tealBright : OraColors.primary,
              ),
              const SizedBox(width: OraSpacing.xs),
              Expanded(
                child: Text(
                  picked == null
                      ? 'Drag the map to place the pin'
                      : (_resolving ? 'Finding location…' : picked.displayLabel),
                  style: OraTypography.body(OraColors.textPrimary)
                      .copyWith(fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          if (_geoError != null) ...[
            const SizedBox(height: OraSpacing.xs),
            Row(
              children: [
                Expanded(
                  child: Text(
                    _geoError!,
                    style: OraTypography.caption(OraColors.danger),
                  ),
                ),
                TextButton(
                  onPressed: _resolveAtCenter,
                  child: const Text('Retry'),
                ),
              ],
            ),
          ],
          const SizedBox(height: OraSpacing.sm),
          OraButton(
            label: 'Confirm $_fieldTitle',
            leadingIcon: Icons.check_circle_outline,
            onPressed: canConfirm ? _confirm : null,
          ),
        ],
      ),
    );
  }
}
