import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../../core/errors/failure_mapper.dart';
import '../../data/availability/driver_availability_remote_data_source.dart';
import '../../domain/location/driver_location_fix.dart';
import '../../domain/location/driver_presence_publisher.dart';
import '../location/driver_location_session.dart';
import 'driver_invites_view_model.dart';

/// Compile-time adaptive presence flag (cost-optimization Phase A).
/// Build with --dart-define=ORA_ADAPTIVE_PRESENCE=true.
/// Fail-safe: non-development builds default to adaptive ON so a forgotten
/// dart-define can never silently ship the expensive fixed-10s path. Dev
/// builds default OFF (legacy cadence) but the local-device APK script sets
/// the flag explicitly; ORA_ADAPTIVE_PRESENCE=false still forces legacy.
const String _kPresenceEnv = String.fromEnvironment(
  'ORA_ENV',
  defaultValue: 'development',
);
const bool kAdaptivePresence = bool.fromEnvironment(
  'ORA_ADAPTIVE_PRESENCE',
  defaultValue: _kPresenceEnv != 'development',
);

class DriverAvailabilityUiState {
  const DriverAvailabilityUiState({
    this.availabilityState = 'offline',
    this.busy = false,
    this.loaded = false,
    this.errorMessage,
    this.restricted = false,
    this.restrictionReason,
    this.balanceMinor,
    this.minOnlineBalanceMinor,
  });

  /// 'online' | 'offline' — last value confirmed by the server.
  final String availabilityState;

  /// A go-online/go-offline call is in flight.
  final bool busy;

  /// The first GET /drivers/availability completed (success or failure).
  final bool loaded;

  final String? errorMessage;

  /// Admin force-offline restriction — go-online returns
  /// AVAILABILITY_RESTRICTED until an operator clears it.
  final bool restricted;
  final String? restrictionReason;

  /// Server-reported wallet balance + the configured go-online minimum
  /// (paisa). Null until the first status fetch that includes them.
  final int? balanceMinor;
  final int? minOnlineBalanceMinor;

  bool get isOnline => availabilityState == 'online';

  /// Whole rupees for display — paisa → Rs.
  String? get balanceRupees =>
      balanceMinor == null ? null : 'Rs ${balanceMinor! ~/ 100}';
  String? get minOnlineBalanceRupees => minOnlineBalanceMinor == null
      ? null
      : 'Rs ${minOnlineBalanceMinor! ~/ 100}';

  bool get balanceBelowMinimum =>
      balanceMinor != null &&
      minOnlineBalanceMinor != null &&
      balanceMinor! < minOnlineBalanceMinor!;

  DriverAvailabilityUiState copyWith({
    String? availabilityState,
    bool? busy,
    bool? loaded,
    String? errorMessage,
    bool? restricted,
    String? restrictionReason,
    int? balanceMinor,
    int? minOnlineBalanceMinor,
    bool clearError = false,
  }) {
    return DriverAvailabilityUiState(
      availabilityState: availabilityState ?? this.availabilityState,
      busy: busy ?? this.busy,
      loaded: loaded ?? this.loaded,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      restricted: restricted ?? this.restricted,
      restrictionReason: restrictionReason ?? this.restrictionReason,
      balanceMinor: balanceMinor ?? this.balanceMinor,
      minOnlineBalanceMinor:
          minOnlineBalanceMinor ?? this.minOnlineBalanceMinor,
    );
  }
}

/// Driver availability (N1) — server is authoritative. The toggle issues the
/// real go-online/go-offline mutation and adopts the returned snapshot; the
/// GET restores persisted state on app start (drivers are otherwise offline
/// by default — never assume online).
class DriverAvailabilityController extends Notifier<DriverAvailabilityUiState> {
  late final DriverAvailabilityRemoteDataSource _remote;
  late final FailureMapper _failures;

  /// Admin force-offline / unrestrict and balance-triggered auto-offline
  /// land server-side — poll so a foregrounded app reflects them within
  /// this interval without needing a toggle or app resume.
  static const _kRefreshInterval = Duration(seconds: 30);

  @override
  DriverAvailabilityUiState build() {
    _remote = ref.read(driverAvailabilityRemoteDataSourceProvider);
    _failures = ref.read(failureMapperProvider);
    Future.microtask(refresh);
    final timer = Timer.periodic(
      _kRefreshInterval,
      (_) => unawaited(refresh()),
    );
    ref.onDispose(timer.cancel);
    return const DriverAvailabilityUiState();
  }

  Future<void> refresh() async {
    try {
      final snap = await _remote.getAvailability();
      state = state.copyWith(
        availabilityState: snap.availabilityState,
        loaded: true,
        clearError: true,
        restricted: snap.restricted,
        restrictionReason: snap.restrictionReason,
        balanceMinor: snap.balanceMinor,
        minOnlineBalanceMinor: snap.minOnlineBalanceMinor,
      );
    } catch (error) {
      state = state.copyWith(
        loaded: true,
        errorMessage: _failures.fromException(error).userMessage,
      );
    }
  }

  Future<void> toggle() async {
    if (state.busy) return;
    state = state.copyWith(busy: true, clearError: true);
    try {
      final snap = state.isOnline
          ? await _remote.goOffline()
          : await _remote.goOnline();
      state = state.copyWith(
        availabilityState: snap.availabilityState,
        busy: false,
        loaded: true,
      );
      // The mutation response only carries the state flag — pull the full
      // snapshot so balance/restriction fields stay fresh.
      unawaited(refresh());
    } catch (error) {
      // Keep the rejection message visible — a refresh would clearError and
      // hide the INSUFFICIENT_ONLINE_BALANCE / AVAILABILITY_RESTRICTED
      // reason. Balance/restriction fields already reflect the last GET.
      state = state.copyWith(
        busy: false,
        errorMessage: _failures.fromException(error).userMessage,
      );
    }
  }
}

final driverAvailabilityProvider =
    NotifierProvider<DriverAvailabilityController, DriverAvailabilityUiState>(
      DriverAvailabilityController.new,
    );

/// Shell-scoped idle presence owner (N2C). Starts a [DriverPresencePublisher]
/// while the driver is online, signed in, and foregrounded — the publisher
/// writes idle-mode location updates so the driver stays in the geo index
/// and N3/N4 matching between trips.
///
/// Lifecycle comes from DriverShellView's WidgetsBindingObserver; sign-out
/// stops it via [onSignedOut].
class DriverPresenceController extends Notifier<bool> {
  late final DriverPresencePublisher _publisher;

  @override
  bool build() {
    _publisher = DriverPresencePublisher(
      remote: ref.read(driverLocationRemoteDataSourceProvider),
      source: ref.read(driverLocationSourceProvider),
      logger: ref.read(appLoggerProvider),
      policy: kAdaptivePresence
          ? const PresencePublishPolicy.adaptive()
          : const PresencePublishPolicy(),
      onLatestFix: (fix) {
        ref.read(driverPresenceLatestFixProvider.notifier).state = fix;
      },
    );
    ref.onDispose(_publisher.dispose);
    ref.listen<bool>(driverAvailabilityProvider.select((s) => s.isOnline), (
      prev,
      next,
    ) {
      _publisher.onAvailability(online: next);
      if (!next) {
        ref.read(driverPresenceLatestFixProvider.notifier).state = null;
      }
    });
    // Pending-invite boost — fires on the FCM nudge AND on poll-discovered
    // actionable invites, whichever arrives (never required for freshness).
    ref.listen<DateTime?>(driverInviteActivityProvider, (prev, next) {
      if (next != null) _publisher.onInviteActivity();
    });
    // Pause idle publishes while the trip publisher streams the same marker.
    ref.listen<bool>(
      driverTripLocationActiveProvider,
      (prev, next) => _publisher.setTripPublishing(next),
    );
    return false;
  }

  void onAppLifecycle(bool resumed) {
    if (resumed) {
      _publisher.onForeground();
    } else {
      _publisher.onBackground();
    }
  }

  void onSignedOut() {
    _publisher.onSignedOut();
    ref.read(driverPresenceLatestFixProvider.notifier).state = null;
  }
}

final driverPresenceProvider = NotifierProvider<DriverPresenceController, bool>(
  DriverPresenceController.new,
);

/// Latest idle-presence GPS fix while the driver is online. Display-only —
/// the driver home map consumes it so it never opens a second GPS watch.
/// Cleared on offline/sign-out.
final driverPresenceLatestFixProvider = StateProvider<DriverLocationFix?>(
  (ref) => null,
);
