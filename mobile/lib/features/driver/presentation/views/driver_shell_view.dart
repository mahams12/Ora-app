import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';
import '../../recent/driver_recents.dart';
import '../view_models/driver_availability_view_model.dart';
import '../widgets/driver_nav_bar.dart';
import '../widgets/driver_ui_kit.dart';
import 'driver_assigned_rides_view.dart';
import 'driver_earnings_view.dart';
import 'driver_home_view.dart';
import 'driver_profile_view.dart';

enum DriverShellPage { home, open, assigned, earnings, profile }

/// Driver shell — prototype drawer navigation (no bottom bar).
class DriverShellView extends ConsumerStatefulWidget {
  const DriverShellView({super.key, this.initialTab = DriverShellPage.home});

  /// Kept for route compatibility; maps legacy tab names to pages.
  final DriverShellPage initialTab;

  @override
  ConsumerState<DriverShellView> createState() => _DriverShellViewState();
}

class _DriverShellViewState extends ConsumerState<DriverShellView>
    with WidgetsBindingObserver {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  late DriverShellPage _page;
  bool _signingOut = false;

  /// Bumped whenever an entry point asks for the requests feed — the Jobs
  /// screen's Requests tab is the single requests surface, so "open" page
  /// requests land there with the tab focused.
  int _requestsFocusNonce = 0;

  DriverShellPage _resolvePage(DriverShellPage tab) =>
      tab == DriverShellPage.open ? DriverShellPage.assigned : tab;

  @override
  void initState() {
    super.initState();
    _page = _resolvePage(widget.initialTab);
    if (widget.initialTab == DriverShellPage.open) _requestsFocusNonce = 1;
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _syncDispatchFcmToken(),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Presence publisher only runs in foreground (no background location).
    if (ref.exists(driverPresenceProvider)) {
      ref
          .read(driverPresenceProvider.notifier)
          .onAppLifecycle(state == AppLifecycleState.resumed);
    }
    // Backend is authoritative — re-pull availability on resume so an
    // admin force-offline or low-balance auto-offline lands immediately.
    if (state == AppLifecycleState.resumed) {
      unawaited(ref.read(driverAvailabilityProvider.notifier).refresh());
    }
  }

  Future<void> _syncDispatchFcmToken() async {
    final profile = ref.read(sessionUserProfileProvider);
    if (profile?.isApprovedDriver != true) {
      return;
    }
    await ref.read(dispatchFcmServiceProvider).syncDriverTokenRegistration();
  }

  @override
  void didUpdateWidget(DriverShellView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab != oldWidget.initialTab) {
      if (widget.initialTab == DriverShellPage.open) {
        _requestsFocusNonce++;
      }
      setState(() => _page = _resolvePage(widget.initialTab));
    }
  }




  void _closeDrawer() {
    if (_scaffoldKey.currentState?.isDrawerOpen ?? false) {
      Navigator.of(context).pop();
    }
  }

  void _selectPage(DriverShellPage page) {
    _closeDrawer();
    if (_page == page) return;
    final recent = switch (page) {
      DriverShellPage.open => DriverRecentDestination.requests,
      DriverShellPage.assigned => DriverRecentDestination.bookings,
      DriverShellPage.earnings => DriverRecentDestination.earnings,
      DriverShellPage.profile => DriverRecentDestination.profile,
      DriverShellPage.home => null,
    };
    if (recent != null) {
      ref.read(driverRecentsProvider.notifier).record(recent);
    }
    setState(() => _page = page);
  }

  /// Requests entries (drawer, home tile, bell, /driver/open deep link)
  /// all land on the Jobs screen's Requests tab — the single feed surface.
  void _openRequests() {
    _closeDrawer();
    ref.read(driverRecentsProvider.notifier).record(
      DriverRecentDestination.requests,
    );
    setState(() {
      _page = DriverShellPage.assigned;
      _requestsFocusNonce++;
    });
  }

  void _openProfile() {
    _closeDrawer();
    context.push(AppRoutes.profile);
  }

  Future<void> _showUnavailable(String feature) {
    _closeDrawer();
    if (feature == 'Wallet' || feature == 'Payouts') {
      ref
          .read(driverRecentsProvider.notifier)
          .record(DriverRecentDestination.wallet);
    }
    return showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            eyebrow: 'Coming later',
            title: feature,
            description:
                '$feature is in the Ora driver prototype but is not wired to '
                'the backend in this build. Nothing is faked.',
          ),
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: 'Got it',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  /// Switch to Driver / Passenger — POST /v1/auth/mode.
  /// The server durably takes the driver offline (ghost-presence guard) and
  /// refuses with ACTIVE_JOB while a trip/delivery is in flight.
  Future<void> _onSwitchToPassenger() async {
    _closeDrawer();
    if (_signingOut) return;
    try {
      final profile = await ref.read(switchModeUseCaseProvider)(
        mode: 'passenger',
      );
      ref.read(sessionUserProfileProvider.notifier).setProfile(profile);
      // Refresh availability → presence publisher stops (isOnline=false).
      unawaited(ref.read(driverAvailabilityProvider.notifier).refresh());
      if (!mounted) return;
      context.go(AppRoutes.home);
    } catch (error) {
      if (!mounted) return;
      final failure = ref.read(failureMapperProvider).fromException(error);
      final isActiveJob =
          failure is ConflictFailure && failure.code == 'ACTIVE_JOB';
      await showOraBottomSheet<void>(
        context: context,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OraSectionHeader(
              eyebrow: 'Switch to passenger',
              title: isActiveJob
                  ? 'Active trip in progress'
                  : 'Cannot switch to passenger mode',
              description: isActiveJob
                  ? 'You have an active trip or delivery. Finish it or '
                        'return the parcel before switching to passenger mode — '
                        'the job is kept in My trips.'
                  : failure.userMessage,
            ),
            const SizedBox(height: OraSpacing.lg),
            if (isActiveJob)
              OraButton(
                label: 'Go to My trips',
                onPressed: () {
                  Navigator.of(context).pop();
                  _selectPage(DriverShellPage.assigned);
                },
              ),
            const SizedBox(height: OraSpacing.xs),
            OraButton(
              label: 'Stay in driver mode',
              variant: OraButtonVariant.secondary,
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      );
    }
  }

  Future<void> _signOut() async {
    _closeDrawer();
    if (_signingOut) return;
    setState(() => _signingOut = true);
    try {
      if (ref.exists(driverPresenceProvider)) {
        ref.read(driverPresenceProvider.notifier).onSignedOut();
      }
      await ref.read(dispatchFcmServiceProvider).clearRegisteredToken();
      await ref.read(logoutUseCaseProvider)();
    } finally {
      if (mounted) setState(() => _signingOut = false);
    }
  }

  String _initials(String? name) {
    final parts = (name ?? '')
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return 'DR';
    if (parts.length == 1) {
      return parts.first
          .substring(0, parts.first.length.clamp(0, 2))
          .toUpperCase();
    }
    return ('${parts.first[0]}${parts.last[0]}').toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final profile = ref.watch(sessionUserProfileProvider);
    final displayName = (profile?.displayName?.trim().isNotEmpty == true)
        ? profile!.displayName!.trim()
        : 'ORA driver';
    final initials = _initials(profile?.displayName);
    // Watching keeps the shell-scoped presence publisher alive; its gates are
    // driven by the availability provider + app lifecycle.
    ref.watch(driverPresenceProvider);
    final availability = ref.watch(driverAvailabilityProvider);

    // Surface toggle/status failures (insufficient balance, admin
    // restriction) as a snackbar the moment they happen.
    ref.listen<String?>(
      driverAvailabilityProvider.select((s) => s.errorMessage),
      (prev, next) {
        if (next == null || next == prev) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(next),
            backgroundColor: OraColors.dangerForeground,
          ),
        );
      },
    );

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: Colors.transparent,
      bottomNavigationBar: DriverNavBar(
        tripsLabel: 'Jobs',
        selected: switch (_page) {
          DriverShellPage.home => DriverNavDestination.home,
          DriverShellPage.assigned => DriverNavDestination.trips,
          DriverShellPage.earnings => DriverNavDestination.earnings,
          DriverShellPage.profile => DriverNavDestination.profile,
          DriverShellPage.open => null,
        },
        onSelect: (dest) => switch (dest) {
          DriverNavDestination.home => _selectPage(DriverShellPage.home),
          DriverNavDestination.trips => _selectPage(DriverShellPage.assigned),
          DriverNavDestination.earnings => _selectPage(
            DriverShellPage.earnings,
          ),
          DriverNavDestination.wallet =>
            context.push(AppRoutes.driverWallet),
          DriverNavDestination.profile => _selectPage(DriverShellPage.profile),
        },
      ),
      drawer: OraDrawerShell(
        avatarInitials: initials,
        avatarData: profile?.avatarData,
        displayName: displayName,
        subtitle: 'Driver profile',
        onProfileTap: _openProfile,
        children: [
          OraDrawerItem(
            title: 'Driver home',
            icon: Icons.speed_rounded,
            iconBackground: OraColors.secondaryMuted,
            iconColor: OraColors.tealBright,
            onTap: () => _selectPage(DriverShellPage.home),
          ),
          OraDrawerItem(
            title: 'Open ride requests',
            icon: Icons.travel_explore_rounded,
            iconBackground: OraColors.secondaryMuted,
            iconColor: OraColors.tealBright,
            onTap: _openRequests,
          ),
          OraDrawerItem(
            title: 'My Rides',
            icon: Icons.route_rounded,
            iconBackground: OraColors.infoMuted,
            iconColor: OraColors.info,
            onTap: () => _selectPage(DriverShellPage.assigned),
          ),
          OraDrawerItem(
            title: 'Earnings',
            icon: Icons.show_chart_rounded,
            iconBackground: OraColors.secondaryMuted,
            iconColor: OraColors.tealBright,
            onTap: () => _selectPage(DriverShellPage.earnings),
          ),
          OraDrawerItem(
            title: 'Wallet',
            icon: Icons.account_balance_wallet_rounded,
            iconBackground: OraColors.primaryMuted,
            iconColor: OraColors.goldSoft,
            onTap: () => context.push(AppRoutes.driverWallet),
          ),
          OraDrawerItem(
            title: 'Vehicle',
            icon: Icons.directions_car_filled_rounded,
            iconBackground: OraColors.navy,
            iconColor: OraColors.textPrimary,
            onTap: () => _showUnavailable('Vehicle'),
          ),
          OraDrawerItem(
            title: 'Documents',
            icon: Icons.description_outlined,
            iconBackground: OraColors.infoMuted,
            iconColor: OraColors.info,
            onTap: () => _showUnavailable('Documents'),
          ),
          const OraDrawerSeparator(),
          OraDrawerItem(
            title: 'Switch to passenger mode',
            subtitle: 'Book your own rides',
            icon: Icons.person_rounded,
            iconBackground: Colors.transparent,
            iconColor: OraColors.goldSoft,
            bareIcon: true,
            showChevron: true,
            onTap: _onSwitchToPassenger,
          ),
          OraDrawerItem(
            title: 'Driver settings',
            icon: Icons.settings_rounded,
            iconBackground: OraColors.surfaceElevated,
            iconColor: OraColors.textSecondary,
            onTap: () => _showUnavailable('Driver settings'),
          ),
          OraDrawerItem(
            title: 'Driver help',
            icon: Icons.help_outline_rounded,
            iconBackground: OraColors.surfaceElevated,
            iconColor: OraColors.textSecondary,
            onTap: () => _showUnavailable('Driver help'),
          ),
          OraDrawerItem(
            title: 'Log out',
            icon: Icons.logout_rounded,
            iconBackground: OraColors.dangerMuted,
            iconColor: OraColors.danger,
            danger: true,
            onTap: _signingOut ? () {} : _signOut,
          ),
        ],
      ),
      body: IndexedStack(
        index: _page.index,
        children: [
          DriverHomeView(
            displayName: displayName,
            avatarInitials: initials,
            avatarData: profile?.avatarData,
            onSwitchToPassenger: () => context.go(AppRoutes.home),
            onOpenProfile: _openProfile,
            onOpenRideRequests: _openRequests,
            onOpenAssignedTrips: () => _selectPage(DriverShellPage.assigned),
            onOpenEarnings: () => _selectPage(DriverShellPage.earnings),
            onUnavailable: _showUnavailable,
            availabilityOnline: availability.isOnline,
            availabilityBusy: availability.busy,
            availabilityLoaded: availability.loaded,
            onToggleAvailability: () => unawaited(
              ref.read(driverAvailabilityProvider.notifier).toggle(),
            ),
            availabilityRestricted: availability.restricted,
            restrictionReason: availability.restrictionReason,
            walletBalanceMinor: availability.balanceMinor,
            minOnlineBalanceMinor: availability.minOnlineBalanceMinor,
            availabilityError: availability.errorMessage,
          ),
          const SizedBox.shrink(),
          _DriverSubpage(
            title: 'My Rides',
            child: DriverAssignedRidesView(
              active: _page == DriverShellPage.assigned,
              requestsFocusNonce: _requestsFocusNonce,
            ),
          ),
          _DriverSubpage(
            title: 'My Earnings',
            subtitle: 'Track your income, trips and performance',
            artHeader: true,
            onBell: _openRequests,
            child: DriverEarningsView(
              active: _page == DriverShellPage.earnings,
            ),
          ),
          DriverProfileView(
            onEditProfile: _openProfile,
            onOpenWallet: () => context.push(AppRoutes.driverWallet),
            onUnavailable: _showUnavailable,
            onSignOut: _signOut,
            signingOut: _signingOut,
          ),
        ],
      ),
    );
  }
}

class _DriverSubpage extends StatelessWidget {
  const _DriverSubpage({
    required this.title,
    required this.child,
    this.subtitle,
    this.artHeader = false,
    this.onBell,
  });

  final String title;
  final String? subtitle;
  final bool artHeader;
  final VoidCallback? onBell;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (artHeader)
          DriverHeroArtHeader(
            title: title,
            subtitle: subtitle,
            trailingIcon: Icons.notifications_outlined,
            trailingTooltip: 'Ride requests',
            onTrailing: onBell,
          )
        else
          DriverOrangeTopBar(title: title),
        Expanded(child: child),
      ],
    );
  }
}
