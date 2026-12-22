import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_database/firebase_database.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/app.dart';
import 'app/config/app_config.dart';
import 'app/config/environment.dart';
import 'core/notifications/dispatch_fcm_background.dart';
import 'core/security/firebase_app_check_bootstrap.dart';
import 'firebase_options.dart';

void _startupMark(String name) {
  if (kDebugMode) {
    debugPrint('[STARTUP] $name ${DateTime.now().toUtc().toIso8601String()}');
  }
}

void _scheduleFirstFrameMark() {
  if (!kDebugMode) {
    return;
  }
  WidgetsBinding.instance.addPostFrameCallback((_) {
    _startupMark('first_frame');
  });
}

/// Opt-in Flutter frame timing → logcat (never invent FPS).
/// Enable with `--dart-define=ORA_FRAME_TIMING=1` on staging/profile builds.
void _installFrameTimingLogger() {
  const enabled = bool.fromEnvironment('ORA_FRAME_TIMING', defaultValue: false);
  if (!enabled) return;
  var sample = 0;
  WidgetsBinding.instance.addTimingsCallback((timings) {
    for (final t in timings) {
      sample += 1;
      final buildMs = t.buildDuration.inMicroseconds / 1000.0;
      final rasterMs = t.rasterDuration.inMicroseconds / 1000.0;
      final totalMs = t.totalSpan.inMicroseconds / 1000.0;
      // ignore: avoid_print — intentional measurable evidence channel
      debugPrint(
        'ORA_FRAME n=$sample buildMs=${buildMs.toStringAsFixed(2)} '
        'rasterMs=${rasterMs.toStringAsFixed(2)} '
        'totalMs=${totalMs.toStringAsFixed(2)}',
      );
    }
  });
}

/// Entrypoint.
///
/// [Firebase.initializeApp] must complete before any Firebase service is
/// accessed. Initialization happens exactly once here — never from Views or
/// feature screens.
///
/// Failures are caught and shown as a non-technical recovery screen. Raw
/// Firebase exceptions are never shown to the user.
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Portrait-only — the app must never rotate to landscape, regardless of
  // the device auto-rotate setting. The manifest also pins
  // android:screenOrientation="portrait" for the native launch window.
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
  ]);
  _startupMark('main_enter');
  _installFrameTimingLogger();

  FlutterError.onError = (details) {
    FlutterError.presentError(details);
  };

  try {
    _startupMark('firebase_init_begin');
    await Firebase.initializeApp(
      options: kIsWeb ? DefaultFirebaseOptions.currentPlatform : null,
    );
    if (!kIsWeb) {
      FirebaseMessaging.onBackgroundMessage(
        firebaseMessagingBackgroundHandler,
      );
    }
    _startupMark('firebase_init_done');
    // Debug/emulator only: skip Play Integrity / reCAPTCHA so Firebase
    // Console test phone numbers work without Chrome. Never in release.
    if (kDebugMode) {
      _startupMark('firebase_auth_settings_begin');
      // setSettings is native-only (not implemented on web).
      if (!kIsWeb) {
        await FirebaseAuth.instance.setSettings(
          appVerificationDisabledForTesting: true,
          // Debug/emulator only: force the in-app reCAPTCHA flow so
          // sendVerificationCode is issued by this app's FirebaseAuth client
          // (which honors useAuthEmulator) instead of being brokered through
          // Google Play services, which cannot reach the local emulator.
          forceRecaptchaFlow: true,
        );
      }
      _startupMark('firebase_auth_settings_done');
      // Zero-cloud local dev: --dart-define=ORA_FIREBASE_EMULATOR_HOST=127.0.0.1
      // (use adb reverse for physical devices). Never active in release builds.
      const emulatorHost = String.fromEnvironment(
        'ORA_FIREBASE_EMULATOR_HOST',
      );
      if (emulatorHost.isNotEmpty) {
        // automaticHostMapping stays off: the define is authoritative. LAN IPs
        // are used as-is, and 127.0.0.1 (adb reverse on physical devices) must
        // not be remapped to the emulator-only 10.0.2.2 alias.
        await FirebaseAuth.instance.useAuthEmulator(
          emulatorHost,
          9099,
          automaticHostMapping: false,
        );
        FirebaseDatabase.instance.useDatabaseEmulator(emulatorHost, 9000);
        debugPrint('ORA FIREBASE EMULATOR = $emulatorHost (auth:9099 rtdb:9000)');
      }
    }

    final env = environmentFromString(
      const String.fromEnvironment('ORA_ENV', defaultValue: 'development'),
    );
    final config = AppConfig.fromEnvironment(env);
    // Debug-only: prove which API the physical device build is targeting.
    // Never log tokens or credentials.
    if (kDebugMode) {
      debugPrint('ORA API BASE URL = ${config.apiBaseUrl}');
    }
    if (config.appCheckEnabled) {
      _startupMark('app_check_begin');
      await activateOraAppCheck(
        useDebugProvider: shouldUseAppCheckDebugProvider(),
      );
      _startupMark('app_check_done');
    }
  } catch (e, st) {
    debugPrint('ORA STARTUP FAILURE: $e\n$st');
    _startupMark('run_app_begin');
    runApp(const _FirebaseInitFailedApp());
    _scheduleFirstFrameMark();
    return;
  }

  _startupMark('run_app_begin');
  runApp(
    const ProviderScope(
      child: OraApp(),
    ),
  );
  _scheduleFirstFrameMark();
}

/// Shown when native Firebase config is missing or invalid.
///
/// Keeps the process alive so the user sees a recoverable message instead of
/// a crash dump. No Firebase APIs are touched from this tree.
class _FirebaseInitFailedApp extends StatelessWidget {
  const _FirebaseInitFailedApp();

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      home: Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'Ora could not start securely.\n\n'
                'Please reinstall the app or contact support if this continues.',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
