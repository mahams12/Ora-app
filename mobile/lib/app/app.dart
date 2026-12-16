import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'di/providers.dart';
import 'router/app_router.dart';
import 'theme/ora_colors.dart';
import 'theme/ora_theme.dart';
import '../../features/auth/presentation/view_models/auth_view_state.dart';
import '../../core/notifications/chat_inbox_watcher.dart';
import '../features/marketplace/data/listing_image_cache.dart';

class OraApp extends ConsumerStatefulWidget {
  const OraApp({super.key});

  @override
  ConsumerState<OraApp> createState() => _OraAppState();
}

class _OraAppState extends ConsumerState<OraApp> with WidgetsBindingObserver {
  var _dispatchFcmStarted = false;
  final _chatInboxWatcher = ChatInboxWatcher();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    _chatInboxWatcher.stop();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didHaveMemoryPressure() {
    // Drop the decoded-image memory layer under pressure — disk entries
    // survive, so recovery is a cheap file read rather than a crash.
    ListingImageCache.instance.handleMemoryPressure();
    imageCache.clear();
  }

  @override
  Widget build(BuildContext context) {
    final config = ref.watch(appConfigProvider);
    final router = ref.watch(appRouterProvider);

    if (!_dispatchFcmStarted) {
      _dispatchFcmStarted = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        unawaited(
          ref.read(dispatchFcmServiceProvider).init(router: router, ref: ref),
        );
      });
    }

    // Chat inbox watcher — follows the session; RTDB nudges raise a local
    // notification the moment another party messages you.
    ref.listen(authStateNotifierProvider, (_, status) {
      if (status == AuthStatus.authenticated ||
          status == AuthStatus.authenticatedReady) {
        // FirebaseAuth.instance throws when Firebase isn't initialized
        // (demo build, tests) — the chat watcher stays off there.
        String? uid;
        try {
          uid = FirebaseAuth.instance.currentUser?.uid;
        } catch (_) {
          uid = null;
        }
        if (uid != null && uid.isNotEmpty) _chatInboxWatcher.start(uid);
      } else {
        _chatInboxWatcher.stop();
      }
    });

    return MaterialApp.router(
      title: 'ORA',
      debugShowCheckedModeBanner: !config.environment.isProduction,
      theme: OraTheme.light(),
      darkTheme: OraTheme.dark(),
      themeMode: ThemeMode.light,
      routerConfig: router,
      builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: OraColors.backgroundGradient,
          ),
          child: child ?? const SizedBox.shrink(),
        ),
      ),
    );
  }
}

/// Notifies go_router when [AuthStatus] changes without recreating the router.
class AuthRouterRefresh extends ChangeNotifier {
  void ping() => notifyListeners();
}

final authRouterRefreshProvider = Provider<AuthRouterRefresh>((ref) {
  final refresh = AuthRouterRefresh();
  ref.listen(authStateNotifierProvider, (previous, next) {
    if (previous != next) {
      refresh.ping();
    }
  });
  ref.onDispose(refresh.dispose);
  return refresh;
});

/// Built once. Redirects re-run when [authRouterRefreshProvider] pings.
final appRouterProvider = Provider<GoRouter>((ref) {
  final refresh = ref.watch(authRouterRefreshProvider);
  return createAppRouter(ref: ref, refreshListenable: refresh);
});
