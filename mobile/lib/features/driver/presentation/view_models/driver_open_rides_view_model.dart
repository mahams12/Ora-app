import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../app/di/providers.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/errors/failure_mapper.dart';
import '../../../../core/notifications/ride_fcm_nudge.dart';
import '../../../../core/storage/idempotency_nonce_store.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/use_cases/ride_use_cases.dart';
import '../../../ride/presentation/offers/offer_display.dart';
import '../open_ride_display.dart';
import 'driver_direct_offer_view_model.dart';
import 'list_polling.dart';

enum DriverOpenRidesPhase { initialLoading, ready, empty, fatalError }

class DriverOpenRidesUiState {
  const DriverOpenRidesUiState({
    this.phase = DriverOpenRidesPhase.initialLoading,
    this.rides = const [],
    this.nextCursor,
    this.isRefreshing = false,
    this.isLoadingMore = false,
    this.errorMessage,
    this.paginationError,
    this.offeringRideId,
    this.lastCreatedOffer,
    this.offerErrorMessage,
    this.offerInfoMessage,
    this.serviceTypeFilter,
    this.categoryFilter,
  });

  final DriverOpenRidesPhase phase;
  final List<OpenRide> rides;
  final String? nextCursor;
  final bool isRefreshing;
  final bool isLoadingMore;
  final String? errorMessage;
  final String? paginationError;
  final String? offeringRideId;
  final RideOffer? lastCreatedOffer;
  final String? offerErrorMessage;
  final String? offerInfoMessage;

  /// Server-side browse filters (GET /v1/rides/open params). `null` = Any.
  /// Narrow what the list returns; never what the driver is eligible for.
  final String? serviceTypeFilter;
  final String? categoryFilter;

  bool get hasActiveFilters =>
      serviceTypeFilter != null || categoryFilter != null;

  bool get hasMore => nextCursor != null && nextCursor!.isNotEmpty;

  bool get canLoadMore =>
      hasMore &&
      !isLoadingMore &&
      !isRefreshing &&
      offeringRideId == null &&
      phase != DriverOpenRidesPhase.initialLoading;

  bool get isOffering => offeringRideId != null;

  DriverOpenRidesUiState copyWith({
    DriverOpenRidesPhase? phase,
    List<OpenRide>? rides,
    String? nextCursor,
    bool? isRefreshing,
    bool? isLoadingMore,
    String? errorMessage,
    String? paginationError,
    String? offeringRideId,
    RideOffer? lastCreatedOffer,
    String? offerErrorMessage,
    String? offerInfoMessage,
    String? serviceTypeFilter,
    String? categoryFilter,
    bool clearNextCursor = false,
    bool clearError = false,
    bool clearPaginationError = false,
    bool clearOffering = false,
    bool clearLastOffer = false,
    bool clearOfferError = false,
    bool clearOfferInfo = false,
    bool clearServiceTypeFilter = false,
    bool clearCategoryFilter = false,
  }) {
    return DriverOpenRidesUiState(
      phase: phase ?? this.phase,
      rides: rides ?? this.rides,
      nextCursor: clearNextCursor ? null : (nextCursor ?? this.nextCursor),
      isRefreshing: isRefreshing ?? this.isRefreshing,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      paginationError: clearPaginationError
          ? null
          : (paginationError ?? this.paginationError),
      offeringRideId: clearOffering
          ? null
          : (offeringRideId ?? this.offeringRideId),
      lastCreatedOffer: clearLastOffer
          ? null
          : (lastCreatedOffer ?? this.lastCreatedOffer),
      offerErrorMessage: clearOfferError
          ? null
          : (offerErrorMessage ?? this.offerErrorMessage),
      offerInfoMessage: clearOfferInfo
          ? null
          : (offerInfoMessage ?? this.offerInfoMessage),
      serviceTypeFilter: clearServiceTypeFilter
          ? null
          : (serviceTypeFilter ?? this.serviceTypeFilter),
      categoryFilter: clearCategoryFilter
          ? null
          : (categoryFilter ?? this.categoryFilter),
    );
  }
}

/// Open-ride discovery via GET /v1/rides/open — not nearby / GEO.
class DriverOpenRidesViewModel
    extends AutoDisposeNotifier<DriverOpenRidesUiState> {
  late final ListOpenRidesUseCase _listOpenRides;
  late final CreateOfferUseCase _createOffer;
  late final FailureMapper _failures;
  late final IdempotencyNonceStore _nonceStore;

  bool _loadMoreInFlight = false;
  bool _refreshInFlight = false;
  int _requestSeq = 0;
  int _offerGen = 0;
  String? _createOpKey;

  /// Bounded auto-refresh — covers FCM-off environments (emulators, killed
  /// push) and stale screens after Android state restoration. Lifetime is
  /// capped by [ListPollingPolicy]; the view pauses it while backgrounded.
  late final BoundedListPoller _poller;
  Timer? _nudgeDebounce;
  bool _nudgePending = false;

  /// Session-local Decline hides only — never a server decline.
  /// Cleared on full refresh / loadInitial so authoritative list returns.
  final Set<String> _sessionDismissedRideIds = <String>{};

  @override
  DriverOpenRidesUiState build() {
    _listOpenRides = ref.read(listOpenRidesUseCaseProvider);
    _createOffer = ref.read(createOfferUseCaseProvider);
    _failures = ref.read(failureMapperProvider);
    _nonceStore = ref.read(idempotencyNonceStoreProvider);
    _poller = BoundedListPoller(
      onTick: () => refresh(),
      policy: ref.read(driverListPollingPolicyProvider),
    );

    // Any ride nudge may carry a passenger counter or assignment — the
    // feed's OpenRide projections (fare, expiry, version) are only as fresh
    // as the last fetch, so a push is worth one debounced reload.
    ref.listen<AsyncValue<RideFcmNudge>>(fcmRideNudgeProvider, (_, next) {
      if (next.value == null) return;
      _onNudge();
    });
    ref.onDispose(() {
      _nudgeDebounce?.cancel();
      _poller.dispose();
    });
    return const DriverOpenRidesUiState();
  }

  void pausePolling() => _poller.pause();

  void resumePolling() => _poller.resume();

  /// Push burst coalescing — at most one immediate fetch plus one
  /// trailing fetch per window, mirroring the offers inbox.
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
      unawaited(refresh());
    });
    unawaited(refresh());
  }

  Future<void> loadInitial() async {
    final seq = ++_requestSeq;
    _sessionDismissedRideIds.clear();
    state = state.copyWith(
      phase: DriverOpenRidesPhase.initialLoading,
      rides: const [],
      clearNextCursor: true,
      clearError: true,
      clearPaginationError: true,
      clearOfferError: true,
      clearOfferInfo: true,
      isRefreshing: false,
      isLoadingMore: false,
    );
    await _fetchPage(seq: seq, append: false, refreshing: false);
    _poller.start();
  }

  Future<void> refresh() async {
    if (_refreshInFlight ||
        state.phase == DriverOpenRidesPhase.initialLoading ||
        state.isOffering) {
      return;
    }
    _refreshInFlight = true;
    final seq = ++_requestSeq;
    // Refresh restores server truth — clear temporary Decline hides.
    _sessionDismissedRideIds.clear();
    state = state.copyWith(
      isRefreshing: true,
      clearError: true,
      clearPaginationError: true,
    );
    try {
      await _fetchPage(seq: seq, append: false, refreshing: true);
    } finally {
      _refreshInFlight = false;
    }
  }

  /// UI-only Decline: hide from this session's list. Not a server decline.
  void dismissRideLocally(String rideId) {
    final id = rideId.trim();
    if (id.isEmpty) return;
    _sessionDismissedRideIds.add(id);
    final remaining = state.rides
        .where((r) => r.rideId != id)
        .toList(growable: false);
    state = state.copyWith(
      rides: remaining,
      phase: remaining.isEmpty
          ? DriverOpenRidesPhase.empty
          : DriverOpenRidesPhase.ready,
      // No success banner — Decline is not a confirmed server action.
      clearOfferInfo: true,
    );
  }

  Future<void> loadMore() async {
    if (!state.canLoadMore || _loadMoreInFlight) return;
    final cursor = state.nextCursor;
    if (cursor == null || cursor.isEmpty) return;

    _loadMoreInFlight = true;
    final seq = ++_requestSeq;
    state = state.copyWith(isLoadingMore: true, clearPaginationError: true);
    try {
      await _fetchPage(
        seq: seq,
        append: true,
        refreshing: false,
        cursor: cursor,
      );
    } finally {
      _loadMoreInFlight = false;
    }
  }

  Future<void> retry() => loadInitial();

  /// Browse filters — applied server-side on the next fetch. Changing a
  /// filter reloads page 1 so results always reflect the active set.
  Future<void> setServiceTypeFilter(String? value) {
    if (value == state.serviceTypeFilter) return Future.value();
    state = value == null
        ? state.copyWith(clearServiceTypeFilter: true)
        : state.copyWith(serviceTypeFilter: value);
    return loadInitial();
  }

  Future<void> setCategoryFilter(String? value) {
    if (value == state.categoryFilter) return Future.value();
    state = value == null
        ? state.copyWith(clearCategoryFilter: true)
        : state.copyWith(categoryFilter: value);
    return loadInitial();
  }

  Future<void> clearFilters() {
    if (!state.hasActiveFilters) return Future.value();
    state = state.copyWith(
      clearServiceTypeFilter: true,
      clearCategoryFilter: true,
    );
    return loadInitial();
  }

  Future<void> submitOffer({
    required OpenRide ride,
    required String type,
    required int amountMinor,
  }) async {
    if (state.isOffering) return;
    if (!driverOfferTypes.contains(type)) return;
    if (amountMinor <= 0) return;

    final gen = ++_offerGen;
    _createOpKey ??= 'open-offer:create:${ride.rideId}:${const Uuid().v4()}';
    state = state.copyWith(
      offeringRideId: ride.rideId,
      clearLastOffer: true,
      clearOfferError: true,
      clearOfferInfo: true,
    );

    try {
      final offer = await _createOffer(
        rideId: ride.rideId,
        body: {
          'type': type,
          'amountMinor': amountMinor,
          'expectedRequestVersion': ride.requestVersion,
        },
        operationKey: _createOpKey!,
      );
      if (gen != _offerGen) return;

      final old = _createOpKey;
      _createOpKey = null;
      if (old != null) unawaited(_nonceStore.clear(old));

      state = state.copyWith(
        clearOffering: true,
        lastCreatedOffer: offer,
        offerInfoMessage:
            'Offer ${offer.offerId} submitted for this request '
            '(${formatOfferAmountMinor(offer.amountMinor, offer.currency)}). '
            'Server-confirmed — not assigned until passenger selects.',
        clearOfferError: true,
      );
    } catch (error, stack) {
      if (gen != _offerGen) return;
      await _handleOfferFailure(
        _failures.fromException(error, stack),
        rideId: ride.rideId,
      );
    }
  }

  Future<void> _handleOfferFailure(
    AppFailure failure, {
    required String rideId,
  }) async {
    final code = failure.maybeWhen(
      conflict: (message, code) => code,
      forbidden: (message) => 'FORBIDDEN',
      validation: (message, fieldErrors) => 'VALIDATION',
      orElse: () => null,
    );

    final unavailable =
        code == 'ALREADY_ASSIGNED' ||
        code == 'STATE_CONFLICT' ||
        code == 'VERSION_CONFLICT';

    final definitiveKeyClear =
        unavailable ||
        code == 'IDEMPOTENCY_KEY_REUSED' ||
        code == 'VALIDATION' ||
        code == 'FORBIDDEN' ||
        code == 'CAPACITY_EXCEEDED' ||
        code == 'JOB_LIMIT_REACHED' ||
        code == 'DRIVER_VEHICLE_MISMATCH' ||
        code == 'DRIVER_NOT_ELIGIBLE' ||
        code == 'OFFER_AMOUNT_MISMATCH';

    if (definitiveKeyClear) {
      final old = _createOpKey;
      _createOpKey = null;
      if (old != null) unawaited(_nonceStore.clear(old));
    }

    var message = failure.userMessage;
    if (unavailable) {
      message =
          'This ride request is no longer available. Refreshing open rides.';
      state = state.copyWith(
        clearOffering: true,
        offerErrorMessage: message,
        clearOfferInfo: true,
        rides: state.rides.where((r) => r.rideId != rideId).toList(),
      );
      unawaited(refresh());
      return;
    }

    // OFFER_STALE arrives as validation (422) — ask driver to refresh.
    if (code == 'VALIDATION') {
      message =
          '${failure.userMessage} Request version may have changed — refresh open rides.';
    }

    state = state.copyWith(
      clearOffering: true,
      offerErrorMessage: message,
      clearOfferInfo: true,
    );
  }

  Future<void> _fetchPage({
    required int seq,
    required bool append,
    required bool refreshing,
    String? cursor,
  }) async {
    try {
      final page = await _listOpenRides(
        limit: openRidesDefaultLimit,
        cursor: cursor,
        serviceType: state.serviceTypeFilter,
        category: state.categoryFilter,
      );
      if (seq != _requestSeq) return;

      final raw = append
          ? _dedupeAppend(state.rides, page.rides)
          : List<OpenRide>.from(page.rides);
      final merged = raw
          .where((r) => !_sessionDismissedRideIds.contains(r.rideId))
          .toList(growable: false);
      final next = page.nextCursor;
      final hasNext = next != null && next.isNotEmpty;

      state = state.copyWith(
        phase: merged.isEmpty
            ? DriverOpenRidesPhase.empty
            : DriverOpenRidesPhase.ready,
        rides: merged,
        nextCursor: hasNext ? next : null,
        clearNextCursor: !hasNext,
        isRefreshing: false,
        isLoadingMore: false,
        clearError: true,
        clearPaginationError: true,
      );
    } catch (error, stack) {
      if (seq != _requestSeq) return;
      final failure = _failures.fromException(error, stack);
      if (append) {
        state = state.copyWith(
          isLoadingMore: false,
          isRefreshing: false,
          paginationError: failure.userMessage,
        );
      } else if (refreshing && state.rides.isNotEmpty) {
        state = state.copyWith(
          isRefreshing: false,
          isLoadingMore: false,
          errorMessage: failure.userMessage,
        );
      } else {
        state = state.copyWith(
          phase: DriverOpenRidesPhase.fatalError,
          isRefreshing: false,
          isLoadingMore: false,
          errorMessage: failure.userMessage,
          rides: const [],
          clearNextCursor: true,
        );
      }
    }
  }

  List<OpenRide> _dedupeAppend(
    List<OpenRide> existing,
    List<OpenRide> incoming,
  ) {
    final seen = existing.map((r) => r.rideId).toSet();
    final out = List<OpenRide>.from(existing);
    for (final ride in incoming) {
      if (seen.add(ride.rideId)) {
        out.add(ride);
      }
    }
    return out;
  }
}

final driverOpenRidesViewModelProvider =
    NotifierProvider.autoDispose<
      DriverOpenRidesViewModel,
      DriverOpenRidesUiState
    >(DriverOpenRidesViewModel.new);
