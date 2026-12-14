import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../../core/errors/failure_mapper.dart';
import '../../../../core/notifications/ride_fcm_nudge.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/repositories/ride_repository.dart';
import 'list_polling.dart';

enum DriverMyOffersPhase { initialLoading, ready, fatalError }

class DriverMyOffersUiState {
  const DriverMyOffersUiState({
    this.phase = DriverMyOffersPhase.initialLoading,
    this.entries = const [],
    this.isRefreshing = false,
    this.errorMessage,
  });

  final DriverMyOffersPhase phase;
  final List<DriverOfferEntry> entries;
  final bool isRefreshing;
  final String? errorMessage;

  DriverMyOffersUiState copyWith({
    DriverMyOffersPhase? phase,
    List<DriverOfferEntry>? entries,
    bool? isRefreshing,
    String? errorMessage,
    bool clearError = false,
  }) {
    return DriverMyOffersUiState(
      phase: phase ?? this.phase,
      entries: entries ?? this.entries,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

/// Offers Given — GET /v1/rides/offers/mine. Server-authoritative; nothing
/// is fabricated. Re-offer submissions reuse the open-rides offer pipeline
/// (the embedded ride projection is the same shape as open discovery).
class DriverMyOffersViewModel
    extends AutoDisposeNotifier<DriverMyOffersUiState> {
  late final RideRepository _repository;
  late final FailureMapper _failures;

  /// Bounded auto-refresh — offer statuses flip without local interaction
  /// (passenger counter / selection), so pending cards must not depend on
  /// pull-to-refresh alone.
  late final BoundedListPoller _poller;
  Timer? _nudgeDebounce;
  bool _nudgePending = false;

  @override
  DriverMyOffersUiState build() {
    _repository = ref.watch(rideRepositoryProvider);
    _failures = ref.watch(failureMapperProvider);
    _poller = BoundedListPoller(
      onTick: () => _load(initial: false),
      policy: ref.read(driverListPollingPolicyProvider),
    );
    ref.listen<AsyncValue<RideFcmNudge>>(fcmRideNudgeProvider, (_, next) {
      if (next.value == null) return;
      _onNudge();
    });
    ref.onDispose(() {
      _nudgeDebounce?.cancel();
      _poller.dispose();
    });
    return const DriverMyOffersUiState();
  }

  void pausePolling() => _poller.pause();

  void resumePolling() => _poller.resume();

  static const Duration nudgeDebounceWindow = Duration(milliseconds: 500);

  void _onNudge() {
    if (_nudgeDebounce != null) {
      _nudgePending = true;
      return;
    }
    _nudgeDebounce = Timer(nudgeDebounceWindow, () {
      _nudgeDebounce = null;
      if (!_nudgePending) return;
      _nudgePending = false;
      unawaited(_load(initial: false));
    });
    unawaited(_load(initial: false));
  }

  Future<void> loadInitial() async {
    await _load(initial: true);
    _poller.start();
  }

  Future<void> refresh() => _load(initial: false);

  Future<void> _load({required bool initial}) async {
    if (!initial && state.isRefreshing) return;
    state = state.copyWith(
      isRefreshing: true,
      clearError: true,
      phase: initial ? DriverMyOffersPhase.initialLoading : state.phase,
    );
    try {
      final entries = await _repository.listMyOffers(limit: 100);
      state = state.copyWith(
        phase: DriverMyOffersPhase.ready,
        entries: entries,
        isRefreshing: false,
        clearError: true,
      );
    } catch (error) {
      final failure = _failures.fromException(error);
      state = state.copyWith(
        phase: initial
            ? DriverMyOffersPhase.fatalError
            : state.phase == DriverMyOffersPhase.initialLoading
            ? DriverMyOffersPhase.fatalError
            : state.phase,
        isRefreshing: false,
        errorMessage: failure.userMessage,
      );
    }
  }
}

final driverMyOffersViewModelProvider =
    AutoDisposeNotifierProvider<DriverMyOffersViewModel, DriverMyOffersUiState>(
      DriverMyOffersViewModel.new,
    );
