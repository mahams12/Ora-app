import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../../core/errors/failure_mapper.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/repositories/ride_repository.dart';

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

  @override
  DriverMyOffersUiState build() {
    _repository = ref.watch(rideRepositoryProvider);
    _failures = ref.watch(failureMapperProvider);
    return const DriverMyOffersUiState();
  }

  Future<void> loadInitial() => _load(initial: true);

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
