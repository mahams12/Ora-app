import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'dispatch_fcm_local_notifications.dart';
import 'dispatch_invite_message.dart';
import 'ride_fcm_nudge.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  await DispatchFcmLocalNotifications.ensureInitialized();
  final invite = DispatchInviteMessage.tryParse(message.data);
  if (invite != null) {
    await DispatchFcmLocalNotifications.showDispatchInvite(
      invite: invite,
      payload: 'dispatch|' + invite.eventId + '|' + (invite.serviceType ?? ''),
    );
    return;
  }
  // Passenger ride-state nudges — high-signal events surface as visible
  // notifications even when the app is backgrounded/terminated. Data-only
  // payloads reach this handler on Android; on iOS, background data-only
  // delivery is best-effort per platform policy.
  final nudge = RideFcmNudge.tryParse(message);
  if (nudge == null) return;
  final key = nudge.eventId ?? nudge.rideId;
  final payload = 'passenger|' + nudge.rideId + '|' + (nudge.eventType ?? '');
  switch (nudge.eventType) {
    case 'ride.offer.received':
      await DispatchFcmLocalNotifications.showOfferReceived(
        eventKey: key,
        payload: payload,
      );
    case 'ride.assigned':
      await DispatchFcmLocalNotifications.showRideProgress(
        eventKey: key,
        title: 'Driver assigned',
        body: 'A driver is on the way to your pickup — tap to follow along.',
        payload: payload,
      );
    case 'ride.driver.arrived':
      await DispatchFcmLocalNotifications.showRideProgress(
        eventKey: key,
        title: 'Driver has arrived',
        body: 'Your driver is at the pickup point.',
        payload: payload,
      );
    case 'ride.cancelled':
      await DispatchFcmLocalNotifications.showRideProgress(
        eventKey: key,
        title: 'Request cancelled',
        body: 'Your request was cancelled — tap to view details.',
        payload: payload,
      );
  }
}
