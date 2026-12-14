import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/ora_button.dart';
import '../../../maps/poc/maplibre_poc_config.dart';

/// What the vendor picked on the map: coordinates are authoritative,
/// [label] is the reverse-geocoded human-readable address (display-only).
class OraPickedLocation {
  const OraPickedLocation({
    required this.label,
    required this.lat,
    required this.lng,
  });

  final String label;
  final double lat;
  final double lng;
}

/// Full-screen map picker — pan the map so the fixed centre pin sits on
/// the property/service location, confirm, and the reverse-geocoded
/// address fills the calling form field. Used by the my_location icons in
/// the service + rental post forms and both registration flows.
///
/// Tiles come from the same MapTiler key as the rest of the app; when the
/// key is missing (or tiles are unreachable) the caller keeps the typed
/// address — the picker fails closed with an honest message.
Future<OraPickedLocation?> showOraMapLocationPicker(
  BuildContext context, {
  double? initialLat,
  double? initialLng,
}) {
  return Navigator.of(context, rootNavigator: true).push<OraPickedLocation>(
    MaterialPageRoute(
      fullscreenDialog: true,
      builder: (_) =>
          _OraMapLocationPickerPage(initialLat: initialLat, initialLng: initialLng),
    ),
  );
}

class _OraMapLocationPickerPage extends ConsumerStatefulWidget {
  const _OraMapLocationPickerPage({this.initialLat, this.initialLng});

  final double? initialLat;
  final double? initialLng;

  @override
  ConsumerState<_OraMapLocationPickerPage> createState() =>
      _OraMapLocationPickerPageState();
}

class _OraMapLocationPickerPageState
    extends ConsumerState<_OraMapLocationPickerPage> {
  // Pakistan default — Lahore centre — when no initial position is known.
  static const _defaultLat = 31.5204;
  static const _defaultLng = 74.3587;

  MapLibreMapController? _controller;
  String? _styleJson;
  String? _loadError;

  double _lat = _defaultLat;
  double _lng = _defaultLng;
  String _address = 'Move the map to your location…';
  bool _resolving = false;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    if (widget.initialLat != null && widget.initialLng != null) {
      _lat = widget.initialLat!;
      _lng = widget.initialLng!;
    }
    _prepareStyle();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  Future<void> _prepareStyle() async {
    if (!MapLibrePoCConfig.hasTileKey) {
      setState(() => _loadError = 'Map is not configured on this build.');
      return;
    }
    try {
      await setHttpHeaders({
        'user-agent': MapLibrePoCConfig.mapTilerUserAgent,
      });
      final raw = await rootBundle.loadString(
        MapLibrePoCConfig.styleAssetPath,
      );
      final injected = raw.replaceAll(
        MapLibrePoCConfig.styleKeyPlaceholder,
        MapLibrePoCConfig.mapTilerApiKey,
      );
      jsonDecode(injected);
      if (!mounted) return;
      setState(() => _styleJson = injected);
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadError = 'Could not load the map.');
    }
  }

  void _onCameraIdle() {
    final position = _controller?.cameraPosition;
    if (position == null) return;
    _lat = position.target.latitude;
    _lng = position.target.longitude;
    // Debounced reverse geocode — camera idle fires in bursts while the
    // inertia settles; only the settled position is worth a lookup.
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), _resolveAddress);
  }

  Future<void> _resolveAddress() async {
    if (!mounted) return;
    setState(() => _resolving = true);
    try {
      final resolved = await ref
          .read(placeSearchPortProvider)
          .reverseGeocode(lat: _lat, lng: _lng);
      if (!mounted) return;
      final label = (resolved.address ?? '').trim();
      setState(() {
        _address = label.isEmpty ? 'Pinned location' : label;
        _resolving = false;
      });
    } catch (_) {
      // Reverse geocoding is best-effort display sugar — the coordinates
      // remain authoritative even when the lookup has no answer.
      if (!mounted) return;
      setState(() {
        _address = 'Pinned location';
        _resolving = false;
      });
    }
  }

  void _confirm() {
    Navigator.of(context).pop(
      OraPickedLocation(
        label: _address == 'Move the map to your location…' ||
                _address == 'Pinned location'
            ? ''
            : _address,
        lat: _lat,
        lng: _lng,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final style = _styleJson;
    return Scaffold(
      backgroundColor: OraColors.surface,
      appBar: AppBar(
        title: const Text('Pick location'),
        leading: IconButton(
          icon: const Icon(Icons.close_rounded),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: _loadError != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(OraSpacing.lg),
                child: Text(
                  '$_loadError\n\nYou can still type the address manually.',
                  textAlign: TextAlign.center,
                  style: OraTypography.body(OraColors.textSecondary),
                ),
              ),
            )
          : style == null
              ? const Center(child: CircularProgressIndicator())
              : Column(
                  children: [
                    Expanded(
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          MapLibreMap(
                            styleString: style,
                            initialCameraPosition: CameraPosition(
                              target: LatLng(_lat, _lng),
                              zoom: 13,
                            ),
                            onMapCreated: (controller) {
                              _controller = controller;
                              // Resolve the initial position so the confirm
                              // button carries a label even without panning.
                              _debounce = Timer(
                                const Duration(milliseconds: 300),
                                _resolveAddress,
                              );
                            },
                            onCameraIdle: _onCameraIdle,
                            myLocationEnabled: true,
                            myLocationTrackingMode:
                                MyLocationTrackingMode.none,
                            compassEnabled: true,
                            rotateGesturesEnabled: false,
                          ),
                          // Fixed centre pin — the map moves under it.
                          const Center(
                            child: Padding(
                              padding: EdgeInsets.only(bottom: 36),
                              child: Icon(
                                Icons.location_on_rounded,
                                size: 44,
                                color: OraColors.primary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(OraSpacing.md),
                      decoration: const BoxDecoration(
                        color: OraColors.surface,
                        boxShadow: [
                          BoxShadow(
                            color: Color(0x22000000),
                            blurRadius: 8,
                            offset: Offset(0, -2),
                          ),
                        ],
                      ),
                      child: SafeArea(
                        top: false,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                if (_resolving)
                                  const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                else
                                  const Icon(
                                    Icons.place_outlined,
                                    size: 18,
                                    color: OraColors.textSecondary,
                                  ),
                                const SizedBox(width: OraSpacing.xs),
                                Expanded(
                                  child: Text(
                                    _address,
                                    style: OraTypography.body(
                                      OraColors.textPrimary,
                                    ),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: OraSpacing.sm),
                            OraButton(
                              label: 'Confirm this location',
                              onPressed: _confirm,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
    );
  }
}
