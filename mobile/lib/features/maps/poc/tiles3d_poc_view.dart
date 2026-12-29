import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../app/theme/ora_colors.dart';
import '../../../app/theme/ora_spacing.dart';

/// Isolated disposable 3D-Tiles proof-of-concept screen.
///
/// Renders MapLibre GL JS + Three.js + OGC 3D Tiles (Re:Earth / Overture
/// buildings) inside a WebView — the same stack as the official
/// maplibre-gl-three example.
///
/// Does NOT replace RideMapPreview / ActiveRideMap.
/// Does NOT connect to RTDB, Google Routes, pricing, or ride state.
class Tiles3dPoCView extends StatefulWidget {
  const Tiles3dPoCView({super.key});

  @override
  State<Tiles3dPoCView> createState() => _Tiles3dPoCViewState();
}

class _Tiles3dPoCViewState extends State<Tiles3dPoCView> {
  late final WebViewController _web;

  bool _pageReady = false;
  String? _fatal;
  int _fps = 0;
  int _tilesLoaded = 0;
  int _tilesVisible = 0;
  int _heapMb = -1;
  String _gl = '';
  String _lastDriver = '';

  // Simulated driver tick (RTDB-shaped: lat/lng/heading) — proves the page can
  // receive live GPS pushes from Flutter the same way ActiveRideMap consumes
  // tripLocations/{rideId}/latest.
  Timer? _driverTimer;
  int _driverStep = 0;
  bool _driverSim = false;

  static const _driverCenter = (lat: 31.5310, lng: 74.4531); // Paragon City

  @override
  void initState() {
    super.initState();
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(OraColors.navy)
      ..addJavaScriptChannel(
        'OraPerf',
        onMessageReceived: (msg) => _onPerfMessage(msg.message),
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onWebResourceError: (err) {
            // Sub-resource failures (tiles/fonts) shouldn't kill the page.
            if (err.isForMainFrame == true) {
              setState(() => _fatal = 'WebView load failed: ${err.description}');
            }
          },
        ),
      )
      ..loadFlutterAsset('assets/poc3d/tiles3d.html');
  }

  void _onPerfMessage(String raw) {
    try {
      final m = jsonDecode(raw) as Map<String, dynamic>;
      if (m['type'] == 'ready') {
        setState(() {
          _pageReady = true;
          _gl = (m['gl'] ?? '') as String;
        });
      } else if (m['type'] == 'stats') {
        setState(() {
          _fps = (m['fps'] ?? 0) as int;
          _tilesLoaded = (m['loaded'] ?? 0) as int;
          _tilesVisible = (m['visible'] ?? 0) as int;
          _heapMb = (m['heapMB'] ?? -1) as int;
          if ((m['gl'] as String?)?.isNotEmpty == true) _gl = m['gl'] as String;
        });
      } else if (m['type'] == 'driver') {
        setState(() => _lastDriver =
            m['err'] != null ? 'err:${m['err']}' : '${m['lat']},${m['lng']} h${m['h']}');
      } else if (m['type'] == 'error') {
        setState(() => _fatal = '${m['message']}');
      }
    } catch (_) {}
  }

  void _toggleDriverSim() {
    setState(() => _driverSim = !_driverSim);
    if (_driverSim) {
      _driverTimer =
          Timer.periodic(const Duration(milliseconds: 900), (_) => _pushDriver());
      _pushDriver();
    } else {
      _driverTimer?.cancel();
      _web.runJavaScript(
        "__t.map.getSource('ora_driver')"
        ".setData({type:'FeatureCollection',features:[]})",
      );
    }
  }

  void _pushDriver() {
    // Circular patrol around Paragon City (~400m radius), 8° heading per tick.
    _driverStep += 1;
    final a = _driverStep * 8 * math.pi / 180;
    const r = 0.0036;
    final lat = _driverCenter.lat + r * math.sin(a);
    final lng = _driverCenter.lng + r * math.cos(a);
    final heading = (_driverStep * 8 + 90) % 360;
    _web.runJavaScript('__oraSetDriver($lat,$lng,$heading)');
  }

  @override
  void dispose() {
    _driverTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: OraColors.navy,
      appBar: AppBar(
        backgroundColor: OraColors.navyElevated,
        foregroundColor: OraColors.textPrimary,
        title: const Text('3D Tiles PoC (WebView)'),
        actions: [
          IconButton(
            tooltip: _driverSim ? 'Stop driver sim' : 'Simulate driver GPS',
            onPressed: _pageReady ? _toggleDriverSim : null,
            icon: Icon(
              _driverSim ? Icons.stop_circle_outlined : Icons.local_taxi,
            ),
          ),
          IconButton(
            tooltip: 'Reload',
            onPressed: () => _web.reload(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: Column(
        children: [
          Material(
            color: OraColors.navyElevated,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(
                OraSpacing.md,
                OraSpacing.xs,
                OraSpacing.md,
                OraSpacing.xs,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      'fps $_fps · tiles $_tilesVisible/$_tilesLoaded vis · '
                      'heap ${_heapMb < 0 ? '—' : '$_heapMb MB'}'
                      '${_lastDriver.isEmpty ? '' : ' · drv $_lastDriver'}',
                      style: const TextStyle(
                        color: OraColors.goldSoft,
                        fontSize: 11,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: _fatal != null
                ? _FailPane(message: _fatal!)
                : WebViewWidget(controller: _web),
          ),
        ],
      ),
      bottomNavigationBar: _gl.isEmpty
          ? null
          : Material(
              color: OraColors.navyElevated,
              child: Padding(
                padding: const EdgeInsets.all(6),
                child: Text(
                  _gl,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: OraColors.textSecondary,
                    fontSize: 10,
                  ),
                ),
              ),
            ),
    );
  }
}

class _FailPane extends StatelessWidget {
  const _FailPane({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(OraSpacing.lg),
        child: Text(
          message,
          textAlign: TextAlign.center,
          style: const TextStyle(color: OraColors.dangerForeground),
        ),
      ),
    );
  }
}
