import 'package:firebase_auth/firebase_auth.dart' show FirebaseAuth;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../app/config/app_config.dart';
import '../../app/config/environment.dart';
import '../../core/errors/failure_mapper.dart';
import '../../core/logging/app_logger.dart';
import '../../core/network/api_client.dart';
import '../../core/network/auth_token_provider.dart';
import '../../core/network/network_config.dart';
import '../../core/security/app_check_token_provider.dart';
import '../../core/security/firebase_app_check_bootstrap.dart';
import '../../core/storage/idempotency_nonce_store.dart';
import '../../core/storage/local_storage.dart';
import '../../core/storage/secure_storage.dart';
import '../../features/auth/data/data_sources/app_config_local_data_source.dart';
import '../../features/auth/data/data_sources/auth_remote_data_source.dart';
import '../../features/auth/data/data_sources/firebase_auth_data_source.dart';
import '../../features/auth/data/repositories/app_config_repository_impl.dart';
import '../../features/auth/data/repositories/auth_repository_impl.dart';
import '../../features/auth/domain/repositories/app_config_repository.dart';
import '../../features/auth/domain/repositories/auth_repository.dart';
import '../../features/auth/domain/use_cases/get_app_bootstrap_use_case.dart';
import '../../features/auth/domain/use_cases/get_current_user_use_case.dart';
import '../../features/auth/domain/use_cases/logout_use_case.dart';
import '../../features/auth/domain/use_cases/refresh_session_use_case.dart';
import '../../features/auth/domain/use_cases/request_otp_use_case.dart';
import '../../features/auth/domain/use_cases/resend_otp_use_case.dart';
import '../../features/auth/domain/use_cases/resolve_auth_profile_use_case.dart';
import '../../features/auth/domain/use_cases/restore_session_use_case.dart';
import '../../features/auth/domain/use_cases/submit_vendor_application_use_case.dart';
import '../../features/auth/domain/use_cases/submit_vendor_onboarding_use_case.dart';
import '../../features/auth/domain/use_cases/switch_mode_use_case.dart';
import '../../features/auth/domain/use_cases/update_display_name_use_case.dart';
import '../../features/auth/domain/use_cases/update_profile_use_case.dart';
import '../../features/auth/domain/use_cases/verify_otp_use_case.dart';
import '../../features/auth/presentation/view_models/auth_state_notifier.dart';
import '../../features/auth/presentation/view_models/auth_view_model.dart';
import '../../features/auth/presentation/view_models/auth_view_state.dart';
import '../../features/auth/presentation/view_models/splash_view_model.dart';
import '../../features/auth/presentation/view_models/splash_view_state.dart';
import '../../features/onboarding/presentation/view_models/onboarding_view_model.dart';
import '../../features/onboarding/presentation/view_models/onboarding_view_state.dart';
import '../../features/passenger/presentation/view_models/home_view_model.dart';
import '../../features/ride/data/data_sources/pricing_remote_data_source.dart';
import '../../features/ride/data/data_sources/ride_remote_data_source.dart';
import '../../features/driver/data/availability/driver_availability_remote_data_source.dart';
import '../../features/driver/data/onboarding/driver_onboarding_remote_data_source.dart';
import '../../features/driver/data/onboarding/driver_onboarding_repository_impl.dart';
import '../../features/driver/data/location/driver_location_remote_data_source.dart';
import '../../features/driver/data/location/geolocator_driver_location_source.dart';
import '../../features/driver/domain/repositories/driver_onboarding_repository.dart';
import '../../features/driver/domain/use_cases/submit_driver_onboarding_use_case.dart';
import '../../features/driver/domain/location/driver_location_source.dart';
import '../../features/ride/data/location/device_geocoder_place_search.dart';
import '../../features/ride/data/location/fallback_place_search.dart';
import '../../features/ride/data/location/geocoding_device_geocoder.dart';
import '../../features/ride/data/location/geolocator_device_location.dart';
import '../../features/ride/data/location/google_places_http_search.dart';
import '../../features/ride/data/location/nominatim_place_search.dart';
import '../../features/ride/data/location/rtdb_trip_location_data_source.dart';
import '../../features/ride/data/repositories/ride_repository_impl.dart';
import '../../features/ride/data/secure_ride_compose_draft_store.dart';
import '../../features/ride/domain/location/trip_location_freshness.dart';
import '../../features/ride/domain/ports/device_location_port.dart';
import '../../features/ride/domain/ports/place_search_port.dart';
import '../../features/ride/domain/ports/pricing_estimate_port.dart';
import '../../features/ride/domain/ports/ride_compose_draft_store.dart';
import '../../features/ride/domain/ports/trip_location_port.dart';
import '../../features/ride/domain/repositories/ride_repository.dart';
import '../../features/ride/domain/use_cases/ride_use_cases.dart';
import '../../features/saved_listings/data/secure_saved_listings_store.dart';
import '../../features/saved_places/data/secure_passenger_places_store.dart';
import '../../features/saved_places/domain/ports/passenger_places_store.dart';
import '../../core/notifications/dispatch_fcm_service.dart';
import '../../core/notifications/ride_fcm_nudge.dart';
import '../../features/driver/data/driver_device_token_remote_data_source.dart';

// ── Environment / Config ──────────────────────────────────────────────────────

/// Active environment — overridden in tests or via `--dart-define=ORA_ENV=...`.
final environmentProvider = Provider<AppEnvironment>(
  (ref) => environmentFromString(
    const String.fromEnvironment('ORA_ENV', defaultValue: 'development'),
  ),
);

final appConfigProvider = Provider<AppConfig>(
  (ref) => AppConfig.fromEnvironment(ref.watch(environmentProvider)),
);

// ── Logging ───────────────────────────────────────────────────────────────────

final appLoggerProvider = Provider<AppLogger>((ref) => ConsoleAppLogger());

// ── Errors ────────────────────────────────────────────────────────────────────

final failureMapperProvider = Provider<FailureMapper>(
  (ref) => const FailureMapper(),
);

// ── Storage ───────────────────────────────────────────────────────────────────

/// Production secure storage (Keychain / Keystore).
final secureStorageProvider = Provider<SecureStorage>(
  (ref) => FlutterSecureStorageImpl(),
);

final localStorageProvider = Provider<LocalStorage>(
  (ref) => InMemoryLocalStorage(),
);

/// Durable Idempotency-Key store for ride mutations (Keychain/Keystore).
final idempotencyNonceStoreProvider = Provider<IdempotencyNonceStore>((ref) {
  const uuid = Uuid();
  return SecureIdempotencyNonceStore(
    secureStorage: ref.watch(secureStorageProvider),
    createNonce: uuid.v4,
  );
});

final rideRemoteDataSourceProvider = Provider<RideRemoteDataSource>(
  (ref) => RideRemoteDataSource(ref.watch(apiClientProvider)),
);

final driverDeviceTokenRemoteDataSourceProvider =
    Provider<DriverDeviceTokenRemoteDataSource>(
      (ref) => DriverDeviceTokenRemoteDataSource(ref.watch(apiClientProvider)),
    );

final dispatchFcmServiceProvider = Provider<DispatchFcmService>(
  (ref) => DispatchFcmService(
    tokenApi: ref.watch(driverDeviceTokenRemoteDataSourceProvider),
    apiClient: ref.watch(apiClientProvider),
  ),
);

/// NOTIF-RIDE-NUDGE: ride-state push hints ("poll now"), never authoritative.
/// Active-ride VMs listen and debounce into an immediate HTTP refresh.
final fcmRideNudgeProvider = StreamProvider<RideFcmNudge>(
  (ref) => ref.watch(dispatchFcmServiceProvider).rideNudges,
);

/// SAVED-PLACES / RECENTS: uid-scoped local persistence via SecureStorage —
/// durable, per-account (keys carry uid), and wiped on logout.
final passengerPlacesStoreProvider = Provider<PassengerPlacesStore>(
  (ref) => SecurePassengerPlacesStore(ref.watch(secureStorageProvider)),
);

/// SAVED-LISTINGS: uid-scoped durable hearted-listing store — same contract
/// as saved places (SecureStorage, wiped on logout).
final savedListingsStoreProvider = Provider<SecureSavedListingsStore>(
  (ref) => SecureSavedListingsStore(ref.watch(secureStorageProvider)),
);

/// COMPOSE-DRAFT: uid-scoped durable ride-request draft via SecureStorage —
/// survives process death; wiped on logout with the rest of the account.
final rideComposeDraftStoreProvider = Provider<RideComposeDraftStore>(
  (ref) => SecureRideComposeDraftStore(ref.watch(secureStorageProvider)),
);

final rideRepositoryProvider = Provider<RideRepository>(
  (ref) => RideRepositoryImpl(
    remote: ref.watch(rideRemoteDataSourceProvider),
    apiClient: ref.watch(apiClientProvider),
    nonceStore: ref.watch(idempotencyNonceStoreProvider),
  ),
);

final createRideUseCaseProvider = Provider<CreateRideUseCase>(
  (ref) => CreateRideUseCase(ref.watch(rideRepositoryProvider)),
);

/// One-shot passenger GPS (Phase 4A). No background tracking.
final deviceLocationPortProvider = Provider<DeviceLocationPort>(
  (ref) => const GeolocatorDeviceLocation(),
);

/// Foreground driver GPS watch (L1). Local only — does not publish.
final driverLocationSourceProvider = Provider<DriverLocationSource>(
  (ref) => const GeolocatorDriverLocationSource(),
);

/// Trip-mode POST /v1/location/update (L2 Step 4). Uses existing ApiClient auth.
final driverLocationRemoteDataSourceProvider =
    Provider<DriverLocationRemoteDataSource>(
      (ref) => ApiDriverLocationRemoteDataSource(ref.watch(apiClientProvider)),
    );

/// Driver availability endpoints (N1) — go-online/go-offline + status GET.
final driverAvailabilityRemoteDataSourceProvider =
    Provider<DriverAvailabilityRemoteDataSource>(
      (ref) =>
          ApiDriverAvailabilityRemoteDataSource(ref.watch(apiClientProvider)),
    );

final driverOnboardingRemoteDataSourceProvider =
    Provider<DriverOnboardingRemoteDataSource>(
      (ref) =>
          ApiDriverOnboardingRemoteDataSource(ref.watch(apiClientProvider)),
    );

final driverOnboardingRepositoryProvider = Provider<DriverOnboardingRepository>(
  (ref) => DriverOnboardingRepositoryImpl(
    remote: ref.watch(driverOnboardingRemoteDataSourceProvider),
    apiClient: ref.watch(apiClientProvider),
  ),
);

final submitDriverOnboardingUseCaseProvider =
    Provider<SubmitDriverOnboardingUseCase>(
      (ref) => SubmitDriverOnboardingUseCase(
        ref.watch(driverOnboardingRepositoryProvider),
      ),
    );

/// Google Places autocomplete + details (Phase 4A). Not Routes.
/// Reverse-geocode additionally falls back to the platform geocoder
/// (GeocodingDeviceGeocoder) — no API key or billing required.
final placeSearchPortProvider = Provider<PlaceSearchPort>((ref) {
  final key = ref.watch(appConfigProvider).googlePlacesApiKey;
  // No Places key (local/test builds) → free OSM Nominatim as primary, so
  // search + reverse geocode still work on devices without an Android
  // Geocoder backend (e.g. some MIUI ROMs). Zero cost, zero keys.
  // Secondary keeps search working when the primary is unreachable —
  // device geocoder for Nominatim-primary builds, Nominatim behind Places.
  // All legs are bounded by FallbackPlaceSearch's hard timeout.
  return FallbackPlaceSearch(
    primary: key.trim().isEmpty
        ? NominatimPlaceSearch()
        : GooglePlacesHttpSearch(apiKey: key),
    secondary: key.trim().isEmpty
        ? DeviceGeocoderPlaceSearch()
        : NominatimPlaceSearch(),
    deviceGeocoder: GeocodingDeviceGeocoder(),
  );
});

/// Backend POST /v1/pricing/estimate (Phase 5C). Never fabricates fares.
final pricingEstimatePortProvider = Provider<PricingEstimatePort>(
  (ref) => PricingRemoteDataSource(ref.watch(apiClientProvider)),
);

/// MAP-2A — read-only RTDB tripLocations/{rideId}/latest (never writes).
final tripLocationPortProvider = Provider<TripLocationPort>((ref) {
  final config = ref.watch(appConfigProvider);
  return RtdbTripLocationDataSource(
    databaseUrl: config.firebaseDatabaseUrl,
    logger: ref.watch(appLoggerProvider),
  );
});

final tripLocationFreshnessPolicyProvider =
    Provider<TripLocationFreshnessPolicy>(
      (ref) => const TripLocationFreshnessPolicy(),
    );

/// Injectable clock for freshness tests.
final tripLocationClockProvider = Provider<DateTime Function()>(
  (ref) => DateTime.now,
);

/// When false, ActiveRideMap shows soft shell (widget tests / soft-fail).
final activeRideMapsEnabledProvider = Provider<bool>((ref) => true);

final getRideUseCaseProvider = Provider<GetRideUseCase>(
  (ref) => GetRideUseCase(ref.watch(rideRepositoryProvider)),
);

final listRidesUseCaseProvider = Provider<ListRidesUseCase>(
  (ref) => ListRidesUseCase(ref.watch(rideRepositoryProvider)),
);

final listOpenRidesUseCaseProvider = Provider<ListOpenRidesUseCase>(
  (ref) => ListOpenRidesUseCase(ref.watch(rideRepositoryProvider)),
);

final listInvitedRidesUseCaseProvider = Provider<ListInvitedRidesUseCase>(
  (ref) => ListInvitedRidesUseCase(ref.watch(rideRepositoryProvider)),
);

final acceptInviteUseCaseProvider = Provider<AcceptInviteUseCase>(
  (ref) => AcceptInviteUseCase(ref.watch(rideRepositoryProvider)),
);

final declineInviteUseCaseProvider = Provider<DeclineInviteUseCase>(
  (ref) => DeclineInviteUseCase(ref.watch(rideRepositoryProvider)),
);

final listOffersUseCaseProvider = Provider<ListOffersUseCase>(
  (ref) => ListOffersUseCase(ref.watch(rideRepositoryProvider)),
);

final createOfferUseCaseProvider = Provider<CreateOfferUseCase>(
  (ref) => CreateOfferUseCase(ref.watch(rideRepositoryProvider)),
);

final withdrawOfferUseCaseProvider = Provider<WithdrawOfferUseCase>(
  (ref) => WithdrawOfferUseCase(ref.watch(rideRepositoryProvider)),
);

final selectOfferUseCaseProvider = Provider<SelectOfferUseCase>(
  (ref) => SelectOfferUseCase(ref.watch(rideRepositoryProvider)),
);

final cancelRideUseCaseProvider = Provider<CancelRideUseCase>(
  (ref) => CancelRideUseCase(ref.watch(rideRepositoryProvider)),
);

final closeRideUseCaseProvider = Provider<CloseRideUseCase>(
  (ref) => CloseRideUseCase(ref.watch(rideRepositoryProvider)),
);

final markEnRouteUseCaseProvider = Provider<MarkEnRouteUseCase>(
  (ref) => MarkEnRouteUseCase(ref.watch(rideRepositoryProvider)),
);

final markArrivedUseCaseProvider = Provider<MarkArrivedUseCase>(
  (ref) => MarkArrivedUseCase(ref.watch(rideRepositoryProvider)),
);

final startRideUseCaseProvider = Provider<StartRideUseCase>(
  (ref) => StartRideUseCase(ref.watch(rideRepositoryProvider)),
);

final completeRideUseCaseProvider = Provider<CompleteRideUseCase>(
  (ref) => CompleteRideUseCase(ref.watch(rideRepositoryProvider)),
);

// Ora Courier — delivery exceptions + return-to-sender.

final failDeliveryUseCaseProvider = Provider<FailDeliveryUseCase>(
  (ref) => FailDeliveryUseCase(ref.watch(rideRepositoryProvider)),
);

final retryDeliveryUseCaseProvider = Provider<RetryDeliveryUseCase>(
  (ref) => RetryDeliveryUseCase(ref.watch(rideRepositoryProvider)),
);

final startReturnUseCaseProvider = Provider<StartReturnUseCase>(
  (ref) => StartReturnUseCase(ref.watch(rideRepositoryProvider)),
);

final completeReturnUseCaseProvider = Provider<CompleteReturnUseCase>(
  (ref) => CompleteReturnUseCase(ref.watch(rideRepositoryProvider)),
);

final submitRatingUseCaseProvider = Provider<SubmitRatingUseCase>(
  (ref) => SubmitRatingUseCase(ref.watch(rideRepositoryProvider)),
);

final getMyRatingUseCaseProvider = Provider<GetMyRatingUseCase>(
  (ref) => GetMyRatingUseCase(ref.watch(rideRepositoryProvider)),
);

// ── Auth token provider ───────────────────────────────────────────────────────

/// Supplies bearer tokens for the Dio interceptor.
///
/// Uses [FirebaseAuthTokenProvider] in production.  Tests can override with
/// [NoAuthTokenProvider] or a mock.
final authTokenProviderProvider = Provider<AuthTokenProvider>((ref) {
  // Build the token provider so it delegates to FirebaseAuth.
  // The firebase data source manages the actual call.
  return FirebaseAuthTokenProvider(
    getIdToken: (forceRefresh) async {
      try {
        return await FirebaseAuth.instance.currentUser?.getIdToken(
          forceRefresh,
        );
      } catch (_) {
        return null;
      }
    },
  );
});

// ── Network ───────────────────────────────────────────────────────────────────

final networkConfigProvider = Provider<NetworkConfig>((ref) {
  final config = ref.watch(appConfigProvider);
  return NetworkConfig(
    baseUrl: config.apiBaseUrl,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
    sendTimeout: const Duration(seconds: 30),
    enableRequestLogging: !config.environment.isProduction,
  );
});

final appCheckTokenProviderProvider = Provider<AppCheckTokenProvider>((ref) {
  final config = ref.watch(appConfigProvider);
  if (!config.appCheckEnabled) {
    return const NoAppCheckTokenProvider();
  }
  return FirebaseAppCheckTokenProvider();
});

final apiClientProvider = Provider<ApiClient>(
  (ref) => ApiClient(
    config: ref.watch(networkConfigProvider),
    authTokenProvider: ref.watch(authTokenProviderProvider),
    appCheckTokenProvider: ref.watch(appCheckTokenProviderProvider),
    logger: ref.watch(appLoggerProvider),
    failureMapper: ref.watch(failureMapperProvider),
  ),
);

// ── Firebase Auth data source ─────────────────────────────────────────────────

final firebaseAuthDataSourceProvider = Provider<FirebaseAuthDataSource>(
  (ref) => FirebaseAuthDataSource(
    failureMapper: ref.watch(failureMapperProvider),
    logger: ref.watch(appLoggerProvider),
  ),
);

// ── Auth remote data source ───────────────────────────────────────────────────

final authRemoteDataSourceProvider = Provider<AuthRemoteDataSource>(
  (ref) => AuthRemoteDataSource(ref.watch(apiClientProvider)),
);

// ── Auth repository ───────────────────────────────────────────────────────────

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepositoryImpl(
    firebaseDataSource: ref.watch(firebaseAuthDataSourceProvider),
    remoteDataSource: ref.watch(authRemoteDataSourceProvider),
    secureStorage: ref.watch(secureStorageProvider),
    apiClient: ref.watch(apiClientProvider),
    logger: ref.watch(appLoggerProvider),
  ),
);

// ── Auth use cases ────────────────────────────────────────────────────────────

final requestOtpUseCaseProvider = Provider<RequestOtpUseCase>(
  (ref) => RequestOtpUseCase(ref.watch(authRepositoryProvider)),
);

final verifyOtpUseCaseProvider = Provider<VerifyOtpUseCase>(
  (ref) => VerifyOtpUseCase(ref.watch(authRepositoryProvider)),
);

final resendOtpUseCaseProvider = Provider<ResendOtpUseCase>(
  (ref) => ResendOtpUseCase(ref.watch(authRepositoryProvider)),
);

final restoreSessionUseCaseProvider = Provider<RestoreSessionUseCase>(
  (ref) => RestoreSessionUseCase(ref.watch(authRepositoryProvider)),
);

final refreshSessionUseCaseProvider = Provider<RefreshSessionUseCase>(
  (ref) => RefreshSessionUseCase(ref.watch(authRepositoryProvider)),
);

final logoutUseCaseProvider = Provider<LogoutUseCase>(
  (ref) => LogoutUseCase(ref.watch(authRepositoryProvider)),
);

final getCurrentUserUseCaseProvider = Provider<GetCurrentUserUseCase>(
  (ref) => GetCurrentUserUseCase(ref.watch(authRepositoryProvider)),
);

final resolveAuthProfileUseCaseProvider = Provider<ResolveAuthProfileUseCase>(
  (ref) => ResolveAuthProfileUseCase(ref.watch(authRepositoryProvider)),
);

final switchModeUseCaseProvider = Provider<SwitchModeUseCase>(
  (ref) => SwitchModeUseCase(ref.watch(authRepositoryProvider)),
);

final submitVendorApplicationUseCaseProvider =
    Provider<SubmitVendorApplicationUseCase>(
      (ref) => SubmitVendorApplicationUseCase(
        ref.watch(authRepositoryProvider),
      ),
    );

final submitVendorOnboardingUseCaseProvider =
    Provider<SubmitVendorOnboardingUseCase>(
      (ref) => SubmitVendorOnboardingUseCase(
        ref.watch(authRepositoryProvider),
      ),
    );

final updateDisplayNameUseCaseProvider = Provider<UpdateDisplayNameUseCase>(
  (ref) => UpdateDisplayNameUseCase(ref.watch(authRepositoryProvider)),
);

final updateProfileUseCaseProvider = Provider<UpdateProfileUseCase>(
  (ref) => UpdateProfileUseCase(ref.watch(authRepositoryProvider)),
);

// ── Auth ViewModels / state ───────────────────────────────────────────────────

/// Global authentication status — used by route guards.
final authStateNotifierProvider =
    NotifierProvider<AuthStateNotifier, AuthStatus>(AuthStateNotifier.new);

/// OTP flow ViewModel.
final authViewModelProvider = NotifierProvider<AuthViewModel, AuthFlowState>(
  AuthViewModel.new,
);

// ── Onboarding ────────────────────────────────────────────────────────────────

/// Onboarding ViewModel — persists displayName; guard owns navigation.
final onboardingViewModelProvider =
    NotifierProvider<OnboardingViewModel, OnboardingViewState>(
      OnboardingViewModel.new,
    );

final homeViewModelProvider = NotifierProvider<HomeViewModel, HomeUiState>(
  HomeViewModel.new,
);

// ── Bootstrap (Phase 1 unchanged) ────────────────────────────────────────────

final appConfigLocalDataSourceProvider = Provider<AppConfigLocalDataSource>(
  (ref) => AppConfigLocalDataSource(ref.watch(appConfigProvider)),
);

final appConfigRepositoryProvider = Provider<AppConfigRepository>(
  (ref) => AppConfigRepositoryImpl(ref.watch(appConfigLocalDataSourceProvider)),
);

final getAppBootstrapUseCaseProvider = Provider<GetAppBootstrapUseCase>(
  (ref) => GetAppBootstrapUseCase(ref.watch(appConfigRepositoryProvider)),
);

final splashViewModelProvider =
    NotifierProvider<SplashViewModel, SplashViewState>(SplashViewModel.new);
