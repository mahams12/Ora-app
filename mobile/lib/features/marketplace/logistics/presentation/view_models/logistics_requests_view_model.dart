/// Ora Move — customer logistics request history (Previous Requests).
///
/// Groups the passenger's own `serviceType=move` rides into Active /
/// Cancelled / Completed. Realtime follows Ora's existing pattern: FCM
/// ride-state nudges are "poll now" hints driving an immediate HTTP refresh,
/// with bounded polling as the authoritative fallback — pushes are never
/// state.
library;

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../core/errors/failure_mapper.dart';
import '../../../../../core/notifications/ride_fcm_nudge.dart';
import '../../../../ride/domain/entities/ride.dart';
import '../../../../ride/domain/repositories/ride_repository.dart';
import '../../../../ride/domain/use_cases/ride_use_cases.dart';

/// States shown in the Active section — everything not terminal.
const _activeStates = <String>{
  'SEARCHING',
  'OFFERS_AVAILABLE',
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'RIDE_COMPLETED',
};

const _completedStates = <String>{'RIDE_CLOSED'};

enum LogisticsRequestsPhase { initialLoading, ready, empty, fatalError }

class LogisticsRequestsUiState {
  const LogisticsRequestsUiState({
    this.phase = LogisticsRequestsPhase.initialLoading,
    this.rides = const [],
    this.errorMessage,
    this.isRefreshing = false,
    this.deleteInProgress = const {},
  });

  final LogisticsRequestsPhase phase;
  final List<Ride> rides;
  final String? errorMessage;
  final bool isRefreshing;

  /// Per-ride delete-in-progress markers so row buttons disable honestly.
  final Set<String> deleteInProgress;

  List<Ride> get active {
    final list = rides
        .where((r) => _activeStates.contains(r.state.toUpperCase()))
        .toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  List<Ride> get cancelled {
    final list = rides
        .where((r) => r.state.toUpperCase() == 'CANCELLED')
        .toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  /// Completed + other historical terminal states (expired/no-show requests
  /// are history too — never fabricated as completed).
  List<Ride> get completed {
    final list = rides.where((r) {
      final s = r.state.toUpperCase();
      return _completedStates.contains(s);
    }).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  /// Terminal but neither cancelled nor completed (EXPIRED, NO_SHOW) —
  /// surfaced under completed-styled history as their own honest status.
  List<Ride> get otherTerminal {
    final list = rides.where((r) {
      final s = r.state.toUpperCase();
      return !_activeStates.contains(s) &&
          s != 'CANCELLED' &&
          !_completedStates.contains(s);
    }).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  LogisticsRequestsUiState copyWith({
    LogisticsRequestsPhase? phase,
    List<Ride>? rides,
    String? errorMessage,
    bool? isRefreshing,
    Set<String>? deleteInProgress,
    bool clearError = false,
  }) {
    return LogisticsRequestsUiState(
      phase: phase ?? this.phase,
      rides: rides ?? this.rides,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      isRefreshing: isRefreshing ?? this.isRefreshing,
      deleteInProgress: deleteInProgress ?? this.deleteInProgress,
    );
  }
}

class LogisticsRequestsViewModel
    extends AutoDisposeNotifier<LogisticsRequestsUiState> {
  late final ListRidesUseCase _listRides;
  late final RideRepository _deleter;
  late final FailureMapper _failures;

  Timer? _pollTimer;
  Timer? _nudgeDebounce;
  bool _refreshInFlight = false;
  bool _disposed = false;
  int _requestSeq = 0;

  /// Bounded fallback polling while the screen is visible — FCM nudges are
  /// the fast path, this is the honest recovery when pushes are dropped.
  static const _pollInterval = Duration(seconds: 20);

  @override
  LogisticsRequestsUiState build() {
    _listRides = ref.read(listRidesUseCaseProvider);
    _deleter = ref.read(rideRepositoryProvider);
    _failures = ref.read(failureMapperProvider);

    // NOTIF-RIDE-NUDGE: any ride-state push refreshes the list — a new offer
    // on an active request or a state change lands without manual refresh.
    ref.listen<AsyncValue<RideFcmNudge>>(fcmRideNudgeProvider, (_, next) {
      if (next.value == null) return;
      _onNudge();
    });

    ref.onDispose(() {
      _disposed = true;
      _pollTimer?.cancel();
      _nudgeDebounce?.cancel();
    });

    Future.microtask(() {
      if (!_disposed) unawaited(loadInitial());
    });
    return const LogisticsRequestsUiState();
  }

  void _onNudge() {
    // Debounce bursts (several events can arrive together).
    _nudgeDebounce?.cancel();
    _nudgeDebounce = Timer(const Duration(milliseconds: 400), () {
      if (!_disposed) unawaited(refresh());
    });
  }

  void _schedulePoll() {
    _pollTimer?.cancel();
    _pollTimer = Timer(_pollInterval, () {
      if (_disposed) return;
      unawaited(refresh());
      _schedulePoll();
    });
  }

  Future<void> loadInitial() async {
    final seq = ++_requestSeq;
    state = state.copyWith(
      phase: LogisticsRequestsPhase.initialLoading,
      rides: const [],
      clearError: true,
    );
    await _fetch(seq);
    _schedulePoll();
  }

  Future<void> refresh() async {
    if (_refreshInFlight) return;
    _refreshInFlight = true;
    final seq = ++_requestSeq;
    state = state.copyWith(isRefreshing: true, clearError: true);
    try {
      await _fetch(seq);
    } finally {
      _refreshInFlight = false;
      if (!_disposed) {
        state = state.copyWith(isRefreshing: false);
      }
    }
  }

  Future<void> _fetch(int seq) async {
    try {
      // Fetch enough for a full history view — the customer's move volume is
      // small; paging controls are unnecessary here. Backend caps limit at 50.
      final page = await _listRides(
        limit: 50,
        serviceType: 'move',
        as: 'passenger',
      );
      if (_disposed || seq != _requestSeq) return;
      state = state.copyWith(
        phase: page.rides.isEmpty
            ? LogisticsRequestsPhase.empty
            : LogisticsRequestsPhase.ready,
        rides: page.rides,
      );
    } catch (err) {
      if (_disposed || seq != _requestSeq) return;
      state = state.copyWith(
        phase: state.rides.isEmpty
            ? LogisticsRequestsPhase.fatalError
            : state.phase,
        errorMessage: _failures.fromException(err).userMessage,
      );
    }
  }

  /// Permanent delete of a cancelled request. Server enforces the
  /// owner+cancelled guards; the outbox audit trail is preserved backend-side.
  Future<String?> deleteCancelled(String rideId) async {
    if (state.deleteInProgress.contains(rideId)) return null;
    state = state.copyWith(
      deleteInProgress: {...state.deleteInProgress, rideId},
    );
    try {
      await _deleter.deleteRide(rideId: rideId);
      if (_disposed) return null;
      final next = {...state.deleteInProgress}..remove(rideId);
      state = state.copyWith(
        deleteInProgress: next,
        rides: state.rides.where((r) => r.rideId != rideId).toList(),
      );
      return null;
    } catch (err) {
      if (_disposed) return _failures.fromException(err).userMessage;
      final next = {...state.deleteInProgress}..remove(rideId);
      state = state.copyWith(deleteInProgress: next);
      return _failures.fromException(err).userMessage;
    }
  }
}

final logisticsRequestsViewModelProvider = NotifierProvider.autoDispose<
    LogisticsRequestsViewModel, LogisticsRequestsUiState>(
  LogisticsRequestsViewModel.new,
);
