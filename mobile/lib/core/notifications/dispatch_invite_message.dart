import 'dispatch_fcm_constants.dart';

/// Parsed D1 dispatch invite (data-only FCM).
class DispatchInviteMessage {
  const DispatchInviteMessage({
    required this.rideId,
    required this.eventId,
    this.waveNumber,
    this.inviteExpiresAt,
    this.serviceType,
    this.category,
  });

  final String rideId;
  final String eventId;
  final String? waveNumber;
  /// Service domain (`ride`/`courier`/`move`) — drives the notification
  /// copy and tap deep-link. Absent on pre-field waves.
  final String? serviceType;
  /// Vehicle class (e.g. `loader_rickshaw`) — shown in the notification
  /// body. Non-sensitive dispatch metadata, never personal data.
  final String? category;
  /// Server-authoritative countdown deadline (may be absent on old payloads).
  final DateTime? inviteExpiresAt;

  static DispatchInviteMessage? tryParse(Map<String, dynamic> data) {
    final type = data[DispatchFcmConstants.dataKeyType];
    if (type != DispatchFcmConstants.messageType) {
      return null;
    }
    final rideId = data[DispatchFcmConstants.dataKeyRideId];
    final eventId = data[DispatchFcmConstants.dataKeyEventId];
    if (rideId is! String ||
        rideId.isEmpty ||
        eventId is! String ||
        eventId.isEmpty) {
      return null;
    }
    final wave = data[DispatchFcmConstants.dataKeyWaveNumber];
    final rawExpiry = data[DispatchFcmConstants.dataKeyInviteExpiresAt];
    final rawService = data['serviceType'];
    final rawCategory = data['category'];
    return DispatchInviteMessage(
      rideId: rideId,
      eventId: eventId,
      waveNumber: wave is String ? wave : null,
      inviteExpiresAt:
          rawExpiry is String ? DateTime.tryParse(rawExpiry) : null,
      serviceType: rawService is String && rawService.isNotEmpty
          ? rawService
          : null,
      category:
          rawCategory is String && rawCategory.isNotEmpty ? rawCategory : null,
    );
  }
}
