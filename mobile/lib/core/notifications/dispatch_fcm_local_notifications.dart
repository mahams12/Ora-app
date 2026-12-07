import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'dispatch_fcm_constants.dart';
import 'dispatch_invite_message.dart';

/// Shows user-visible notifications for data-only D1 dispatch messages.
class DispatchFcmLocalNotifications {
  DispatchFcmLocalNotifications._();

  static final FlutterLocalNotificationsPlugin _plugin =
      FlutterLocalNotificationsPlugin();

  static bool _initialized = false;

  static FlutterLocalNotificationsPlugin get plugin => _plugin;

  static Future<void> ensureInitialized({
    void Function(String payload)? onNotificationTap,
  }) async {
    if (_initialized) {
      return;
    }
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const initSettings = InitializationSettings(android: androidInit);
    await _plugin.initialize(
      initSettings,
      onDidReceiveNotificationResponse: (response) {
        final payload = response.payload;
        if (payload != null && payload.isNotEmpty) {
          onNotificationTap?.call(payload);
        }
      },
    );
    final android =
        _plugin.resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>();
    await android?.createNotificationChannel(
      AndroidNotificationChannel(
        DispatchFcmConstants.notificationChannelId,
        DispatchFcmConstants.notificationChannelName,
        importance: Importance.high,
        // High-importance heads-up notifications with vibration + the
        // platform default sound — explicit so behavior doesn't depend on
        // plugin defaults. Android channels are immutable once created:
        // this declaration governs fresh installs; existing installs keep
        // the channel they already created (also high-importance).
        enableVibration: true,
        vibrationPattern: Int64List.fromList([0, 350, 120, 350]),
        playSound: true,
        showBadge: true,
      ),
    );
    _initialized = true;
  }

  static Future<void> showDispatchInvite({
    required DispatchInviteMessage invite,
    required String payload,
  }) async {
    await ensureInitialized();
    final details = NotificationDetails(
      android: AndroidNotificationDetails(
        DispatchFcmConstants.notificationChannelId,
        DispatchFcmConstants.notificationChannelName,
        importance: Importance.high,
        priority: Priority.high,
        enableVibration: true,
        vibrationPattern: Int64List.fromList([0, 350, 120, 350]),
        playSound: true,
      ),
    );
    final copy = _dispatchCopy(invite);
    await _plugin.show(
      invite.eventId.hashCode,
      copy.$1,
      copy.$2,
      details,
      payload: payload,
    );
    if (kDebugMode) {
      debugPrint(
        '[D1_FCM] local notification eventId=${invite.eventId} '
        'rideId=${invite.rideId}',
      );
    }
  }

  /// Service-aware notification copy. Payloads stay identifiers-only — the
  /// vehicle class is non-sensitive dispatch metadata; precise locations
  /// and cargo contents never travel through push.
  static (String, String) _dispatchCopy(DispatchInviteMessage invite) {
    final vehicle = switch (invite.category) {
      'loader_rickshaw' => 'Loader/Rickshaw',
      'pickup' => 'Pickup',
      'van' => 'Van',
      'truck' => 'Truck',
      _ => null,
    };
    return switch (invite.serviceType) {
      'move' => (
          'New cargo delivery request',
          vehicle != null
              ? '$vehicle cargo nearby — open Ora to review and make an offer.'
              : 'Open Ora to review the cargo details and make an offer.',
        ),
      'courier' => (
          'New courier delivery request',
          'Open Ora to review the parcel details and make an offer.',
        ),
      _ => (
          'New ride request',
          'Open Ora to view available rides near you.',
        ),
    };
  }

  /// Passenger-facing alert for a partner/driver offer arriving on their
  /// request. Shown for `ride.offer.received` nudges — foreground (the app
  /// also refreshes offers live) and backgrounded/terminated alike.
  static Future<void> showOfferReceived({
    required String eventKey,
    required String payload,
  }) async {
    await ensureInitialized();
    final details = NotificationDetails(
      android: AndroidNotificationDetails(
        DispatchFcmConstants.notificationChannelId,
        DispatchFcmConstants.notificationChannelName,
        importance: Importance.high,
        priority: Priority.high,
        enableVibration: true,
        vibrationPattern: Int64List.fromList([0, 350, 120, 350]),
        playSound: true,
      ),
    );
    await _plugin.show(
      eventKey.hashCode,
      'New offer received',
      'A driver has made an offer on your request — tap to review it.',
      details,
      payload: payload,
    );
  }

  /// Passenger-facing alert for assignment/progress milestones — keeps the
  /// customer informed when the app isn't in the foreground.
  static Future<void> showRideProgress({
    required String eventKey,
    required String title,
    required String body,
    required String payload,
  }) async {
    await ensureInitialized();
    final details = NotificationDetails(
      android: AndroidNotificationDetails(
        DispatchFcmConstants.notificationChannelId,
        DispatchFcmConstants.notificationChannelName,
        importance: Importance.high,
        priority: Priority.high,
        enableVibration: true,
        vibrationPattern: Int64List.fromList([0, 350, 120, 350]),
        playSound: true,
      ),
    );
    await _plugin.show(eventKey.hashCode, title, body, details,
        payload: payload);
  }
}
