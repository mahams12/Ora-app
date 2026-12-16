import 'dart:async';

import 'package:firebase_database/firebase_database.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'dispatch_fcm_local_notifications.dart';

/// Watches `chatInbox/{uid}` in RTDB and raises a local notification the
/// moment another party messages you — works in the emulator where no real
/// FCM send exists, and doubles as an instant in-app nudge in production.
///
/// Suppression rules:
///  - Startup attach seeds the seen map without notifying (no storm of stale
///    notifications for threads you already know about).
///  - Nudges where `lastMessageBy == myUid` are own echoes — skipped.
///  - While a thread's chat screen is open ([openThreadId]) its nudges are
///    skipped — the message is already on screen.
class ChatInboxWatcher {
  ChatInboxWatcher({FirebaseDatabase? database}) : _database = database;

  final FirebaseDatabase? _database;
  final Map<String, String> _seenLastMessageAt = {};
  StreamSubscription<DatabaseEvent>? _addedSub;
  StreamSubscription<DatabaseEvent>? _changedSub;
  String? _uid;
  bool _seeded = false;

  /// Thread currently open in the chat screen — its nudges don't notify.
  static String? openThreadId;

  static const String _channelId = 'ora_chat_messages';
  static const String _channelName = 'Chat messages';

  void start(String uid) {
    if (uid.isEmpty || _uid == uid) return;
    // FirebaseDatabase.instance throws when Firebase isn't initialized
    // (demo build, tests) — the watcher simply stays off there.
    final FirebaseDatabase db;
    try {
      db = _database ?? FirebaseDatabase.instance;
    } catch (_) {
      return;
    }
    stop();
    _uid = uid;
    final ref = db.ref('chatInbox/$uid');
    // Seed the seen map with the current snapshot first — the initial
    // child_added burst then matches `previous == lastAt` and stays silent.
    ref.get().then((snap) {
      for (final child in snap.children) {
        final v = child.value;
        if (v is Map && v['lastMessageAt'] is String && child.key != null) {
          _seenLastMessageAt[child.key!] = v['lastMessageAt'] as String;
        }
      }
      _seeded = true;
    });
    void onError(Object e) {
      if (kDebugMode) {
        debugPrint('[CHAT_INBOX] rtdb listener degraded: ${e.runtimeType}');
      }
    }

    _addedSub = ref.onChildAdded.listen(_onEvent, onError: onError);
    _changedSub = ref.onChildChanged.listen(_onEvent, onError: onError);
  }

  void stop() {
    _addedSub?.cancel();
    _changedSub?.cancel();
    _addedSub = null;
    _changedSub = null;
    _seenLastMessageAt.clear();
    _uid = null;
    _seeded = false;
  }

  Future<void> _onEvent(DatabaseEvent event) async {
    final threadId = event.snapshot.key;
    final value = event.snapshot.value;
    if (threadId == null || value is! Map) return;
    final lastBy = value['lastMessageBy'];
    final lastAt = value['lastMessageAt'];
    if (lastBy is! String || lastAt is! String) return;

    final previous = _seenLastMessageAt[threadId];
    _seenLastMessageAt[threadId] = lastAt;

    // First attach: seed existing threads silently — only genuinely newer
    // nudges may notify.
    if (!_seeded || previous == lastAt) return;
    if (lastBy == _uid) return;
    if (openThreadId == threadId) return;

    final title = value['title'] is String
        ? value['title'] as String
        : 'New message';
    final preview =
        value['preview'] is String ? value['preview'] as String : '';
    await _notify(
      threadId: threadId,
      kind: value['kind'] is String ? value['kind'] as String : 'rental',
      title: title,
      body: preview.isEmpty ? 'New message received' : preview,
    );
  }

  Future<void> _notify({
    required String threadId,
    required String kind,
    required String title,
    required String body,
  }) async {
    await DispatchFcmLocalNotifications.ensureInitialized();
    final plugin = DispatchFcmLocalNotifications.plugin;
    final android = plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    await android?.createNotificationChannel(
      const AndroidNotificationChannel(
        _channelId,
        _channelName,
        importance: Importance.high,
        playSound: true,
        enableVibration: true,
        showBadge: true,
      ),
    );
    await plugin.show(
      threadId.hashCode,
      title,
      body,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          importance: Importance.high,
          priority: Priority.high,
          playSound: true,
          enableVibration: true,
        ),
      ),
      payload: 'chat|$kind|$threadId',
    );
    if (kDebugMode) {
      debugPrint('[CHAT_INBOX] notified thread=$threadId');
    }
  }
}
