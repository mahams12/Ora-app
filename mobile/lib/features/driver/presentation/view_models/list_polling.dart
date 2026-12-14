import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Bounded auto-refresh policy for list feeds (no FCM / Firestore
/// listeners). A fixed tick interval while the host view is alive plus a
/// hard lifetime cap so a forgotten screen cannot poll forever — worst
/// case is `maxLifetime / interval` requests, and autoDispose providers
/// stop the moment the route leaves the stack.
class ListPollingPolicy {
  const ListPollingPolicy({
    this.interval = const Duration(seconds: 20),
    this.maxLifetime = const Duration(minutes: 8),
  });

  final Duration interval;
  final Duration maxLifetime;
}

/// Timer-driven bounded refresh for a list view model. Mirrors
/// `OfferPollingPolicy`'s contract at feed granularity: start after the
/// first load, pause while the app is backgrounded (the host view's
/// WidgetsBindingObserver drives [pause]/[resume]), expire permanently
/// after [ListPollingPolicy.maxLifetime] until the next explicit refresh,
/// and never run two ticks concurrently — the VM's own refresh guards do
/// the in-flight deduping.
class BoundedListPoller {
  BoundedListPoller({
    required Future<void> Function() onTick,
    this.policy = const ListPollingPolicy(),
    DateTime Function()? now,
  }) : _onTick = onTick,
       _now = now ?? DateTime.now;

  final Future<void> Function() _onTick;
  final ListPollingPolicy policy;

  /// Injectable clock — tests drive virtual time deterministically
  /// (DateTime.now ignores fakeAsync zones).
  final DateTime Function() _now;

  Timer? _timer;
  DateTime? _startedAt;
  bool _running = false;
  bool _paused = false;
  bool _expired = false;
  bool _disposed = false;
  bool _tickInFlight = false;

  bool get isPaused => _paused;

  /// The lifetime window elapsed — a manual pull or resume does a
  /// one-shot refresh instead of restarting the loop.
  bool get isExpired => _expired;

  /// Begin (or re-arm) the bounded loop. The lifetime window starts on
  /// the first call only — later calls restart ticking but never extend
  /// the window, so total requests stay bounded. Pause state is preserved:
  /// a refresh completing after the app backgrounded must not wake the
  /// loop — the next [resume] handles that.
  void start() {
    if (_disposed) return;
    _startedAt ??= _now();
    _expired = false;
    _running = true;
    _schedule();
  }

  /// Backgrounded — stop ticking without losing the lifetime window.
  void pause() {
    _paused = true;
    _timer?.cancel();
    _timer = null;
  }

  /// Foregrounded: a live window resumes the loop; an expired window
  /// earns a single catch-up tick rather than a restarted loop.
  void resume() {
    if (_disposed || !_running) return;
    _paused = false;
    if (_expired) {
      unawaited(_tick());
      return;
    }
    _schedule();
  }

  /// Stop permanently — terminal errors and teardown.
  void stop() {
    _running = false;
    _timer?.cancel();
    _timer = null;
  }

  void dispose() {
    _disposed = true;
    stop();
  }

  Future<void> _tick() async {
    if (_tickInFlight) return;
    _tickInFlight = true;
    try {
      await _onTick();
    } finally {
      _tickInFlight = false;
    }
  }

  void _schedule() {
    _timer?.cancel();
    _timer = null;
    if (_disposed || _paused || _expired || !_running) return;
    final started = _startedAt;
    if (started != null &&
        _now().difference(started) >= policy.maxLifetime) {
      _expired = true;
      return;
    }
    _timer = Timer(policy.interval, () async {
      if (_disposed || _paused || _expired || !_running) return;
      await _tick();
      _schedule();
    });
  }
}

/// Injectable policy — tests override with short intervals/lifetimes.
final driverListPollingPolicyProvider = Provider<ListPollingPolicy>(
  (ref) => const ListPollingPolicy(),
);
