import 'dart:async';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router/routes.dart';
import '../../features/driver/data/driver_device_token_remote_data_source.dart';
import '../../features/driver/presentation/view_models/driver_invites_view_model.dart';
import '../../features/driver/presentation/view_models/driver_open_rides_view_model.dart';
import '../../features/marketplace/rental/presentation/views/rental_chat_view.dart';
import '../../features/marketplace/services/presentation/views/service_inquiry_thread_view.dart';
import '../network/api_client.dart';
import 'dispatch_fcm_local_notifications.dart';
import 'dispatch_invite_message.dart';
import 'ride_fcm_nudge.dart';

/// D1 client: register FCM token, show dispatch invites, navigate on tap.
class DispatchFcmService {
  DispatchFcmService({
    required DriverDeviceTokenRemoteDataSource tokenApi,
    required ApiClient apiClient,
  })  : _tokenApi = tokenApi,
        _apiClient = apiClient;

  final DriverDeviceTokenRemoteDataSource _tokenApi;
  final ApiClient _apiClient;

  final _seenEventIds = <String>{};
  StreamSubscription<RemoteMessage>? _foregroundSub;
  StreamSubscription<RemoteMessage>? _openedSub;
  String? _lastRegisteredToken;
  // Which registration path the last successful token sync used, so token
  // refreshes re-register on the correct (role-gated) endpoint.
  bool _lastRegistrationWasPassenger = false;

  /// NOTIF-RIDE-NUDGE: ride-state messages (non-invite, carries rideId).
  /// Consumers treat these as "poll now" hints — payloads are never state.
  final _rideNudgeController = StreamController<RideFcmNudge>.broadcast();
  Stream<RideFcmNudge> get rideNudges => _rideNudgeController.stream;

  Future<void> init({
    required GoRouter router,
    required WidgetRef ref,
  }) async {
    await DispatchFcmLocalNotifications.ensureInitialized(
      onNotificationTap: (payload) {
        _routeNotificationTap(router, ref, payload);
      },
    );

    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission();

    _foregroundSub ??=
        FirebaseMessaging.onMessage.listen((message) async {
      await _handleMessage(message, router: router, ref: ref, fromTap: false);
    });

    _openedSub ??= FirebaseMessaging.onMessageOpenedApp.listen((message) {
      unawaited(
        _handleMessage(message, router: router, ref: ref, fromTap: true),
      );
    });

    final initial = await messaging.getInitialMessage();
    if (initial != null) {
      await _handleMessage(initial, router: router, ref: ref, fromTap: true);
    }

    messaging.onTokenRefresh.listen((token) {
      unawaited(
        _lastRegistrationWasPassenger
            ? _registerPassengerToken(token)
            : _registerToken(token),
      );
    });
  }

  /// Messaging instance, or null when Firebase isn't initialized (tests,
  /// degraded startup). Token sync is best-effort — invites still arrive via
  /// the invited-rides HTTP listing, so a missing instance must never crash.
  FirebaseMessaging? get _messagingOrNull {
    try {
      return FirebaseMessaging.instance;
    } catch (_) {
      return null;
    }
  }

  Future<void> syncDriverTokenRegistration() async {
    final token = await _messagingOrNull?.getToken();
    if (token == null || token.isEmpty) {
      return;
    }
    await _registerToken(token);
  }

  /// NOTIF-RS-PUSH — passenger token sync; hits the role-gated
  /// /device-tokens route so ride-state nudges can reach passengers.
  Future<void> syncPassengerTokenRegistration() async {
    final token = await _messagingOrNull?.getToken();
    if (token == null || token.isEmpty) {
      return;
    }
    await _registerPassengerToken(token);
  }

  Future<void> clearRegisteredToken() async {
    final token = _lastRegisteredToken ??
        await _messagingOrNull?.getToken();
    if (token == null || token.isEmpty) {
      return;
    }
    try {
      if (_lastRegistrationWasPassenger) {
        await _tokenApi.clearPassengerToken(
          token: token,
          context: _apiClient.newContext(),
        );
      } else {
        await _tokenApi.clearToken(
          token: token,
          context: _apiClient.newContext(),
        );
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('[D1_FCM] clear token failed: ${e.runtimeType}');
      }
    }
    _lastRegisteredToken = null;
  }

  Future<void> _registerToken(String token) async {
    if (token == _lastRegisteredToken && !_lastRegistrationWasPassenger) {
      return;
    }
    await _tokenApi.registerToken(
      token: token,
      context: _apiClient.newContext(),
    );
    _lastRegisteredToken = token;
    _lastRegistrationWasPassenger = false;
    if (kDebugMode) {
      debugPrint('[D1_FCM] device token registered (hash only in server logs)');
    }
  }

  Future<void> _registerPassengerToken(String token) async {
    if (token == _lastRegisteredToken && _lastRegistrationWasPassenger) {
      return;
    }
    await _tokenApi.registerPassengerToken(
      token: token,
      context: _apiClient.newContext(),
    );
    _lastRegisteredToken = token;
    _lastRegistrationWasPassenger = true;
    if (kDebugMode) {
      debugPrint('[RS_FCM] passenger device token registered');
    }
  }

  Future<void> _handleMessage(
    RemoteMessage message, {
    required GoRouter router,
    required WidgetRef ref,
    required bool fromTap,
  }) async {
    final invite = DispatchInviteMessage.tryParse(message.data);
    if (invite == null) {
      _emitRideNudge(message);
      return;
    }
    if (!_markEventSeen(invite.eventId)) {
      return;
    }
    if (fromTap) {
      _navigateToOpenRides(
        router,
        ref,
        eventId: invite.eventId,
        serviceType: invite.serviceType,
      );
      return;
    }
    await DispatchFcmLocalNotifications.showDispatchInvite(
      invite: invite,
      payload: 'dispatch|${invite.eventId}|${invite.serviceType ?? ''}',
    );
    _refreshOpenRides(ref);
  }

  /// Emit a ride nudge for non-invite messages carrying a rideId.
  /// Dedupes by eventId when the backend provides one; id-less nudges pass
  /// through (consumer-side debounce absorbs duplicates).
  void _emitRideNudge(RemoteMessage message) {
    if (_rideNudgeController.isClosed) return;
    final nudge = RideFcmNudge.tryParse(message);
    if (nudge == null) return;
    final eventId = nudge.eventId;
    if (eventId != null && !_markEventSeen(eventId)) {
      return;
    }
    _showPassengerAlert(nudge);
    _rideNudgeController.add(nudge);
  }

  bool _markEventSeen(String eventId) {
    if (_seenEventIds.contains(eventId)) {
      return false;
    }
    _seenEventIds.add(eventId);
    if (_seenEventIds.length > 200) {
      _seenEventIds.remove(_seenEventIds.first);
    }
    return true;
  }

  void _navigateToOpenRides(
    GoRouter router,
    WidgetRef ref, {
    required String eventId,
    String? serviceType,
  }) {
    _markEventSeen(eventId);
    // Service-aware deep link — cargo/courier invites land in the
    // logistics partner shell; passenger rides in the driver open feed.
    if (serviceType == 'move' || serviceType == 'courier') {
      router.go(AppRoutes.logisticsVendorHome);
    } else {
      router.go(AppRoutes.driverOpen);
    }
    _refreshOpenRides(ref);
  }

  /// Route a local-notification tap. Payloads are prefixed at creation:
  /// `dispatch|<eventId>|<serviceType>` for invites, `passenger|<rideId>`
  /// for passenger alerts, `chat|<kind>|<threadId>` for inquiry messages.
  /// Bare ids (pre-prefix installs) fall back to the driver open feed,
  /// matching historical behavior.
  void _routeNotificationTap(GoRouter router, WidgetRef ref, String payload) {
    final parts = payload.split('|');
    if (parts.length >= 3 && parts.first == 'chat') {
      _navigateToChat(router, kind: parts[1], threadId: parts[2]);
      return;
    }
    if (parts.length >= 2 && parts.first == 'dispatch') {
      _navigateToOpenRides(
        router,
        ref,
        eventId: parts[1],
        serviceType: parts.length > 2 && parts[2].isNotEmpty ? parts[2] : null,
      );
      return;
    }
    if (parts.length >= 2 && parts.first == 'passenger') {
      final rideId = parts[1];
      final eventType = parts.length > 2 ? parts[2] : '';
      // Event-aware destination — offers go to the inbox, active milestones
      // to the live ride, terminal events to the historical detail.
      if (eventType == 'ride.assigned' ||
          eventType == 'ride.driver.arrived' ||
          eventType == 'ride.driver.en_route' ||
          eventType == 'ride.started') {
        router.go(AppRoutes.activeRidePath(rideId));
      } else if (eventType == 'ride.cancelled' ||
          eventType == 'ride.completed' ||
          eventType == 'ride.closed' ||
          eventType == 'ride.expired') {
        router.go(AppRoutes.rideHistoryDetailPath(rideId));
      } else {
        router.go(AppRoutes.offersInboxPath(rideId));
      }
      return;
    }
    _navigateToOpenRides(router, ref, eventId: payload);
  }

  /// Open the tapped chat thread directly on the root navigator — chat
  /// screens are pushed (not go_router routes), so the thread view lands on
  /// top of whatever page is current.
  void _navigateToChat(
    GoRouter router, {
    required String kind,
    required String threadId,
  }) {
    final nav = router.routerDelegate.navigatorKey.currentState;
    if (nav == null) return;
    if (kind == 'service') {
      unawaited(
        nav.push(
          MaterialPageRoute<void>(
            builder: (_) => ServiceInquiryThreadView(threadId: threadId),
          ),
        ),
      );
    } else {
      unawaited(
        nav.push(
          MaterialPageRoute<void>(
            builder: (_) => RentalChatView(threadId: threadId),
          ),
        ),
      );
    }
  }

  /// Passenger-visible alerts for high-signal lifecycle events. Everything
  /// else stays a silent poll-hint — notification noise is a product bug.
  void _showPassengerAlert(RideFcmNudge nudge) {
    final key = nudge.eventId ?? nudge.rideId;
    final payload = 'passenger|${nudge.rideId}|${nudge.eventType ?? ''}';
    switch (nudge.eventType) {
      case 'ride.offer.received':
        unawaited(
          DispatchFcmLocalNotifications.showOfferReceived(
            eventKey: key,
            payload: payload,
          ),
        );
      case 'ride.assigned':
        unawaited(
          DispatchFcmLocalNotifications.showRideProgress(
            eventKey: key,
            title: 'Driver assigned',
            body: 'A driver is on the way to your pickup — tap to follow along.',
            payload: payload,
          ),
        );
      case 'ride.driver.arrived':
        unawaited(
          DispatchFcmLocalNotifications.showRideProgress(
            eventKey: key,
            title: 'Driver has arrived',
            body: 'Your driver is at the pickup point.',
            payload: payload,
          ),
        );
      case 'ride.cancelled':
        unawaited(
          DispatchFcmLocalNotifications.showRideProgress(
            eventKey: key,
            title: 'Request cancelled',
            body: 'Your request was cancelled — tap to view details.',
            payload: payload,
          ),
        );
    }
  }

  void _refreshOpenRides(WidgetRef ref) {
    // Record invite activity for the adaptive presence boost — fires on the
    // nudge itself so the cadence tightens even before the refresh lands.
    ref.read(driverInviteActivityProvider.notifier).state = DateTime.now();
    unawaited(
      ref.read(driverOpenRidesViewModelProvider.notifier).refresh(),
    );
    // Dispatch invites arrive via the same nudge — resync the authoritative
    // invite feed so countdown cards appear even if the app was restarted.
    unawaited(
      ref.read(driverInvitesViewModelProvider.notifier).refresh(),
    );
  }

  void dispose() {
    unawaited(_foregroundSub?.cancel());
    unawaited(_openedSub?.cancel());
    _foregroundSub = null;
    _openedSub = null;
    unawaited(_rideNudgeController.close());
  }
}
