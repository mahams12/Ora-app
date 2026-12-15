import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../ride/domain/entities/ride.dart';

/// One-shot driver GPS fix for request-card distance/ETA math.
///
/// Returns null when location is unavailable (permission denied, services
/// off, timeout) — callers must hide distance/ETA rather than invent them.
/// autoDispose so each visit to the Requests tab earns a fresh fix.
final driverCurrentPositionProvider =
    FutureProvider.autoDispose<LatLngPoint?>((ref) async {
  try {
    final location = await ref
        .read(deviceLocationPortProvider)
        .getCurrentLocation();
    return LatLngPoint(lat: location.lat, lng: location.lng);
  } catch (_) {
    return null;
  }
});
