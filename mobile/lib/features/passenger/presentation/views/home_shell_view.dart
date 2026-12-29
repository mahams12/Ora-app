import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../core/constants/app_constants.dart';
import '../../../super_app/recent/recent_activity.dart';
import '../../../super_app/presentation/widgets/unavailable_feature_sheet.dart';
import '../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';
import 'passenger_home_view.dart';
import '../../../../features/ride/presentation/views/ride_history_view.dart';

enum PassengerShellPage { home, rides }

/// Authenticated passenger shell with the existing prototype drawer.
class HomeShellView extends ConsumerStatefulWidget {
  const HomeShellView({super.key});

  @override
  ConsumerState<HomeShellView> createState() => _HomeShellViewState();
}

class _HomeShellViewState extends ConsumerState<HomeShellView> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  PassengerShellPage _page = PassengerShellPage.home;

  /// Vendor-status propagation: admin actions (approve / reject / request
  /// info / suspend / unsuspend) must reach the phone within seconds even
  /// though there is no push channel for them. While the user has any
  /// vendor application on record the canonical profile is re-fetched on a
  /// short interval; transitions are surfaced proactively, once each.
  Timer? _vendorStatusTimer;
  final Map<String, String> _lastVendorStatuses = {};
  bool _vendorStatusPrimed = false;
  bool _vendorStatusSheetOpen = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _syncPassengerFcmToken(),
    );
    _vendorStatusTimer = Timer.periodic(
      const Duration(seconds: 10),
      (_) => _pollVendorStatuses(),
    );
  }

  @override
  void dispose() {
    _vendorStatusTimer?.cancel();
    super.dispose();
  }

  Future<void> _pollVendorStatuses() async {
    if (!mounted) return;
    final before = ref.read(sessionUserProfileProvider);
    if (before == null || before.vendorApplications.isEmpty) {
      // Never applied for any vendor role — there is nothing an admin
      // action could change for this account, so stay silent and cheap.
      _lastVendorStatuses.clear();
      _vendorStatusPrimed = false;
      return;
    }
    final priorStatuses = Map<String, String>.from(_lastVendorStatuses);
    final wasPrimed = _vendorStatusPrimed;
    try {
      await ref
          .read(authStateNotifierProvider.notifier)
          .refreshCanonicalProfile();
    } catch (_) {
      return; // transient failure — next tick retries
    }
    if (!mounted) return;
    final after = ref.read(sessionUserProfileProvider);
    if (after == null) return;
    _lastVendorStatuses
      ..clear()
      ..addAll(after.vendorApplications);
    if (!wasPrimed) {
      // First snapshot establishes the baseline — no announcements for
      // states the user already knows about.
      _vendorStatusPrimed = true;
      return;
    }
    for (final entry in after.vendorApplications.entries) {
      final prev = priorStatuses[entry.key];
      final next = entry.value;
      if (prev == next) continue;
      await _announceVendorStatusChange(entry.key, next);
      break; // one sheet at a time — remaining transitions surface next tick
    }
  }

  /// Proactive, once-per-transition feedback when an admin action lands
  /// while the vendor is inside the app.
  Future<void> _announceVendorStatusChange(String type, String next) async {
    if (!mounted || _vendorStatusSheetOpen) return;
    final vertical = type == 'rental' ? 'rental host' : 'service provider';
    String? title;
    String? description;
    String? note;
    switch (next) {
      case 'approved':
        title = 'Application approved — welcome aboard';
        description =
            'Your $vertical application was just approved. Your partner '
            'dashboard is unlocked — open it from the Earn tab.';
      case 'rejected':
      case 'info_requested':
        // Fetch the exact admin note so the vendor knows what happened
        // without hunting for it.
        try {
          final apiClient = ref.read(apiClientProvider);
          final response = await apiClient.get<Map<String, dynamic>>(
            '/vendors/$type/application-status',
            context: apiClient.newContext(),
          );
          final data =
              (response.data?['data'] as Map<String, dynamic>?) ?? const {};
          note = next == 'rejected'
              ? (data['rejectionReason'] as String?)
              : (data['infoRequestNote'] as String?);
        } catch (_) {}
        if (next == 'rejected') {
          title = 'Application update — not approved';
          description =
              'Your $vertical application was reviewed and not approved '
              'this time. You can update your details and apply again — '
              'there is no limit on resubmissions.';
        } else {
          title = 'Application update — changes requested';
          description =
              'The review team needs a correction on your $vertical '
              'application before they can approve it.';
        }
      case 'suspended':
        title = 'Partner access suspended';
        description =
            'Your $vertical access was suspended by the review team. You '
            'cannot submit or resubmit applications while suspended — '
            'contact ORA support if you believe this is a mistake.';
      default:
        return;
    }
    if (!mounted) return;
    _vendorStatusSheetOpen = true;
    await showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            eyebrow: 'Partner access',
            title: title,
            description: description,
          ),
          if (note != null && note.isNotEmpty) ...[
            const SizedBox(height: OraSpacing.md),
            Container(
              padding: const EdgeInsets.all(OraSpacing.sm),
              decoration: BoxDecoration(
                color: OraColors.primaryMuted.withValues(alpha: 0.25),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: OraColors.primaryMuted),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Message from the review team',
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(note, style: OraTypography.body(OraColors.textPrimary)),
                ],
              ),
            ),
          ],
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: 'Got it',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
    _vendorStatusSheetOpen = false;
  }

  /// NOTIF-RS-PUSH — passengers register an FCM token so ride-state nudges
  /// can reach them. Role-gated server-side; failures are non-fatal.
  Future<void> _syncPassengerFcmToken() async {
    final profile = ref.read(sessionUserProfileProvider);
    if (profile?.role != 'passenger') {
      return;
    }
    try {
      await ref
          .read(dispatchFcmServiceProvider)
          .syncPassengerTokenRegistration();
    } catch (_) {
      // Token sync is best-effort; ride state stays authoritative over HTTP.
    }
  }

  void _openDrawer() => _scaffoldKey.currentState?.openDrawer();

  void _closeDrawer() {
    if (_scaffoldKey.currentState?.isDrawerOpen ?? false) {
      Navigator.of(context).pop();
    }
  }

  void _selectPage(PassengerShellPage page) {
    _closeDrawer();
    if (_page == page) return;
    setState(() => _page = page);
  }

  void _openRideRequest(String? categoryId, {String? serviceType}) {
    final uri = Uri(
      path: AppRoutes.rideRequest,
      queryParameters: {
        if (categoryId != null && categoryId.isNotEmpty) 'category': categoryId,
        if (serviceType != null && serviceType.isNotEmpty)
          'service': serviceType,
      },
    );
    final route = uri.toString();
    if (serviceType == 'intercity') {
      ref
          .read(recentActivityProvider.notifier)
          .record(
            RecentActivity(
              kind: RecentActivityKind.intercity,
              id: 'intercity',
              title: 'Intercity',
              subtitle: 'Book a ride',
              imageAsset: AppConstants.homeIntercityRoadAsset,
              route: route,
              atMs: DateTime.now().millisecondsSinceEpoch,
            ),
          );
    }
    context.push(route);
  }

  Future<void> _showUnavailable(String feature) {
    _closeDrawer();
    return showUnavailableFeatureSheet(context, feature);
  }

  /// One row per earning role, gated by the server-authoritative profile:
  /// never applied → registration flow; pending → under-review state;
  /// approved → that role's posting/dashboard; rejected → re-apply;
  /// suspended → contact support. Posting pages are additionally blocked
  /// by the route guard for deep links.
  Future<void> _showEarnSheet() async {
    _closeDrawer();
    final profile = ref.read(sessionUserProfileProvider);
    String? statusOf(String type) => profile?.vendorStatusFor(type);

    Widget row({
      required IconData icon,
      required String title,
      required String subtitle,
      required VoidCallback onTap,
    }) => OraListRow(
      leading: OraIconBadge(icon: icon),
      title: title,
      subtitle: subtitle,
      onTap: () {
        Navigator.of(context).pop();
        onTap();
      },
    );

    Widget rowFor({
      required String type,
      required IconData icon,
      required String registerTitle,
      required String registerSubtitle,
      required String dashboardTitle,
      required String dashboardSubtitle,
      required String registerRoute,
      required String dashboardRoute,
      required String pendingTitle,
      VoidCallback? onApprovedTap,
    }) {
      return switch (statusOf(type)) {
        'approved' => row(
          icon: icon,
          title: dashboardTitle,
          subtitle: dashboardSubtitle,
          onTap: onApprovedTap ?? () => context.push(dashboardRoute),
        ),
        'pending' => row(
          icon: Icons.hourglass_top_outlined,
          title: registerTitle,
          subtitle: 'Application under review',
          onTap: () => _showAccessGateSheet(
            title: pendingTitle,
            description:
                'Your application was received and is waiting for admin '
                'review. We will notify you once it is approved.',
          ),
        ),
        'suspended' => row(
          icon: Icons.block_outlined,
          title: registerTitle,
          subtitle: 'Suspended — contact support',
          onTap: () => _showAccessGateSheet(
            title: 'Access suspended',
            description:
                'This partner access is suspended. Contact ORA support '
                'for help.',
          ),
        ),
        'info_requested' => row(
          icon: Icons.edit_note_rounded,
          title: registerTitle,
          subtitle: 'Changes requested — tap to see what to fix',
          onTap: () => _showInfoRequestedSheet(
            type: type,
            registerRoute: registerRoute,
          ),
        ),
        'rejected' => row(
          icon: icon,
          title: registerTitle,
          subtitle: 'Application rejected — tap to see why',
          onTap: () => _showInfoRequestedSheet(
            type: type,
            registerRoute: registerRoute,
          ),
        ),
        _ => row(
          icon: icon,
          title: registerTitle,
          subtitle: registerSubtitle,
          onTap: () => context.push(registerRoute),
        ),
      };
    }

    // Operating roles are mutually exclusive (Driver XOR Logistics
    // Partner): a logistics partner never sees the driver earning row and
    // a driver never sees the cargo row. Legacy dual-approved accounts
    // (operatingRole == null) see both — the first tap locks the choice
    // server-side via POST /v1/auth/operating-role.
    final operatingRole = profile?.operatingRole;

    final Widget? driverRow = operatingRole == 'logistics_partner'
        ? null
        : switch (profile?.driverStatus) {
            'pending' => row(
                icon: Icons.hourglass_top_outlined,
                title: 'Switch to Driver',
                subtitle: 'Application under review',
                onTap: _onSwitchToDriver,
              ),
            'suspended' => row(
                icon: Icons.block_outlined,
                title: 'Switch to Driver',
                subtitle: 'Suspended — contact support',
                onTap: _onSwitchToDriver,
              ),
            _ => row(
                icon: Icons.directions_car_filled_rounded,
                title: 'Switch to Driver',
                subtitle: profile?.isApprovedDriver == true
                    ? 'Go to driver mode'
                    : 'Register your vehicle',
                onTap: _onSwitchToDriver,
              ),
          };

    await showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const OraSectionHeader(
            eyebrow: 'Partner with ORA',
            title: 'Earn on ORA',
            description:
                'Choose how you want to earn — drive passengers, deliver '
                'cargo, list a property, or offer your services.',
          ),
          const SizedBox(height: OraSpacing.md),
          if (driverRow != null) ...[
            driverRow,
            const SizedBox(height: OraSpacing.xs),
          ],
          if (operatingRole != 'driver') ...[
            rowFor(
              type: 'cargo',
              icon: Icons.local_shipping_outlined,
              registerTitle: 'Switch to Logistics',
              registerSubtitle: 'Register your truck or cargo vehicle',
              dashboardTitle: 'Switch to Logistics',
              dashboardSubtitle: 'Post and manage transport listings',
              registerRoute: AppRoutes.cargoRegistration,
              dashboardRoute: AppRoutes.logisticsVendorHome,
              pendingTitle: 'Cargo application under review',
              onApprovedTap: () => unawaited(_enterLogistics()),
            ),
            const SizedBox(height: OraSpacing.xs),
          ],
          rowFor(
            type: 'rental',
            icon: Icons.home_work_outlined,
            registerTitle: 'Switch to Rental',
            registerSubtitle: 'List your property and start earning',
            dashboardTitle: 'Switch to Rental',
            dashboardSubtitle: 'Post and manage rental properties',
            registerRoute: AppRoutes.rentalRegistration,
            dashboardRoute: AppRoutes.rentalVendorHome,
            pendingTitle: 'Rental host application under review',
          ),
          const SizedBox(height: OraSpacing.xs),
          rowFor(
            type: 'service',
            icon: Icons.handyman_outlined,
            registerTitle: 'Switch to Services',
            registerSubtitle: 'Offer services on the ORA marketplace',
            dashboardTitle: 'Switch to Services',
            dashboardSubtitle: 'Post and manage your services',
            registerRoute: AppRoutes.serviceVendorRegistration,
            dashboardRoute: AppRoutes.vendorHome,
            pendingTitle: 'Service provider application under review',
          ),
        ],
      ),
    );
  }

  /// The admin asked for changes on this application — fetch the live
  /// application status so the vendor sees the exact request note (the /me
  /// snapshot only carries the status string, not the note), then let them
  /// resubmit through the registration form.
  Future<void> _showInfoRequestedSheet({
    required String type,
    required String registerRoute,
  }) async {
    String note = '';
    String statusLabel = 'info_requested';
    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.get<Map<String, dynamic>>(
        '/vendors/$type/application-status',
        context: apiClient.newContext(),
      );
      final data = (response.data?['data'] as Map<String, dynamic>?) ?? const {};
      statusLabel = (data['applicationStatus'] as String?) ?? statusLabel;
      note = statusLabel == 'rejected'
          ? ((data['rejectionReason'] as String?) ?? '')
          : ((data['infoRequestNote'] as String?) ?? '');
    } catch (_) {
      // Fall through — the sheet still explains the state and offers the
      // resubmission path even if the note cannot be loaded right now.
    }
    final isRejected = statusLabel == 'rejected';
    if (!mounted) return;
    await showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            eyebrow: 'Partner access',
            title: isRejected
                ? 'Your application was not approved'
                : 'Changes requested on your application',
            description: isRejected
                ? 'The review team was unable to approve your application. '
                    'You can update your details and apply again below.'
                : 'The review team needs a correction before they can '
                    'approve your application. Read their message below, '
                    'then update your details and resubmit.',
          ),
          if (note.isNotEmpty) ...[
            const SizedBox(height: OraSpacing.md),
            Container(
              padding: const EdgeInsets.all(OraSpacing.sm),
              decoration: BoxDecoration(
                color: OraColors.primaryMuted.withValues(alpha: 0.25),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: OraColors.primaryMuted),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isRejected
                        ? 'Reason given by the review team'
                        : 'Message from the review team',
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                  const SizedBox(height: OraSpacing.xxs),
                  Text(note, style: OraTypography.body(OraColors.textPrimary)),
                ],
              ),
            ),
          ],
          if (!isRejected && statusLabel != 'info_requested') ...[
            const SizedBox(height: OraSpacing.sm),
            Text(
              'This application is no longer awaiting changes — its status '
              'was updated. Pull down to refresh.',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: isRejected ? 'Apply again' : 'Update application',
            trailingIcon: Icons.arrow_forward_rounded,
            onPressed: () {
              Navigator.of(context).pop();
              context.push(registerRoute);
            },
          ),
          const SizedBox(height: OraSpacing.xs),
          OraButton(
            label: 'Not now',
            variant: OraButtonVariant.secondary,
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  Future<void> _showAccessGateSheet({
    required String title,
    required String description,
  }) {
    return showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            eyebrow: 'Partner access',
            title: title,
            description: description,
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

  void _openProfile() {
    _closeDrawer();
    context.push(AppRoutes.profile);
  }

  void _openDriverTools() {
    _closeDrawer();
    context.go(AppRoutes.driverHome);
  }

  Future<void> _showDriverGateSheet(String title) {
    return showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(eyebrow: 'Driver access', title: title),
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: 'Got it',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  Future<void> _onSwitchToDriver() async {
    _closeDrawer();
    // Role/driverStatus can change server-side after bootstrap (e.g. ops approval).
    // Refresh authoritative GET /v1/auth/me before gating driver shell entry.
    try {
      await ref
          .read(authStateNotifierProvider.notifier)
          .refreshCanonicalProfile();
    } catch (_) {
      // Fall through — gate uses last known session profile.
    }

    if (!mounted) return;
    final profile = ref.read(sessionUserProfileProvider);
    ref
        .read(appLoggerProvider)
        .info(
          'driver_mode_gate',
          metadata: {
            'uid': profile?.uid,
            'role': profile?.role,
            'driverStatus': profile?.driverStatus,
            'profileComplete': profile?.profileComplete,
            'isApprovedDriver': profile?.isApprovedDriver == true,
          },
        );

    if (profile?.isApprovedDriver == true) {
      // Dual-approved legacy account with no resolved role — lock in the
      // driver operating role before entering the driver shell.
      if (profile?.needsOperatingRoleSelection == true) {
        try {
          await ref
              .read(authStateNotifierProvider.notifier)
              .selectOperatingRole('driver');
        } catch (_) {
          if (mounted) {
            await _showDriverGateSheet(
              'Could not select driver mode — please try again',
            );
          }
          return;
        }
        if (!mounted) return;
      }
      _openDriverTools();
      return;
    }
    if (profile?.driverStatus == 'pending') {
      await _showDriverGateSheet('Application under review');
      return;
    }
    if (profile?.driverStatus == 'suspended') {
      await _showDriverGateSheet('Driver account suspended — contact support');
      return;
    }
    await context.push<void>(AppRoutes.driverRegistration);
  }

  /// Logistics dashboard entry — for dual-approved legacy accounts the
  /// first tap locks 'logistics_partner' as the operating role server-side
  /// (Driver and Logistics roles are mutually exclusive), then navigates.
  Future<void> _enterLogistics() async {
    if (ref.read(sessionUserProfileProvider)?.needsOperatingRoleSelection ==
        true) {
      try {
        await ref
            .read(authStateNotifierProvider.notifier)
            .selectOperatingRole('logistics_partner');
      } catch (_) {
        if (mounted) {
          await _showAccessGateSheet(
            title: 'Could not select logistics mode',
            description: 'Please try again.',
          );
        }
        return;
      }
      if (!mounted) return;
    }
    await context.push<void>(AppRoutes.logisticsVendorHome);
  }

  Future<void> _signOut() async {
    _closeDrawer();
    if (ref.read(sessionUserProfileProvider)?.role == 'passenger') {
      await ref.read(dispatchFcmServiceProvider).clearRegisteredToken();
    }
    final vm = ref.read(homeViewModelProvider.notifier);
    await vm.logout();
  }

  @override
  Widget build(BuildContext context) {
    final homeState = ref.watch(homeViewModelProvider);
    final vm = ref.read(homeViewModelProvider.notifier);
    final sessionProfile = ref.watch(sessionUserProfileProvider);
    final displayName = homeState.displayName?.trim().isNotEmpty == true
        ? homeState.displayName!.trim()
        : 'ORA passenger';

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: Colors.transparent,
      bottomNavigationBar: OraModuleBottomBar(
        selected: _page == PassengerShellPage.rides
            ? OraModuleDestination.rides
            : OraModuleDestination.home,
      ),
      drawer: OraDrawerShell(
        avatarInitials: homeState.avatarInitials,
        avatarData: sessionProfile?.avatarData,
        displayName: displayName,
        subtitle: 'View profile',
        onProfileTap: _openProfile,
        children: [
          OraDrawerItem(
            title: 'Home',
            icon: Icons.home_rounded,
            iconBackground: OraColors.primaryMuted,
            iconColor: OraColors.goldSoft,
            onTap: () => _selectPage(PassengerShellPage.home),
          ),
          OraDrawerItem(
            title: 'My rides',
            icon: Icons.history_rounded,
            iconBackground: OraColors.infoMuted,
            iconColor: OraColors.info,
            onTap: () => _selectPage(PassengerShellPage.rides),
          ),
          OraDrawerItem(
            title: 'Saved',
            icon: Icons.favorite_rounded,
            iconBackground: OraColors.primaryMuted,
            iconColor: OraColors.primary,
            onTap: () {
              _closeDrawer();
              context.push(AppRoutes.saved);
            },
          ),
          OraDrawerItem(
            title: 'Refer & earn',
            icon: Icons.card_giftcard_rounded,
            iconBackground: OraColors.primaryMuted,
            iconColor: OraColors.accentCoral,
            subtitle: 'Get Rs 200 per friend',
            onTap: () => _showUnavailable('Refer & earn'),
          ),
          const OraDrawerSeparator(),
          OraDrawerItem(
            title: 'Earn on ORA',
            subtitle: 'Drive, deliver, host or serve',
            icon: Icons.payments_rounded,
            iconBackground: Colors.transparent,
            iconColor: OraColors.textPrimary,
            bareIcon: true,
            showChevron: true,
            onTap: _showEarnSheet,
          ),
          OraDrawerItem(
            title: 'MapLibre PoC',
            subtitle: 'Disposable renderer test — not production',
            icon: Icons.map_outlined,
            iconBackground: OraColors.infoMuted,
            iconColor: OraColors.info,
            onTap: () {
              _closeDrawer();
              context.push(AppRoutes.mapLibrePoc);
            },
          ),
          OraDrawerItem(
            title: '3D Tiles PoC',
            subtitle: 'GL JS + Three.js buildings — not production',
            icon: Icons.location_city_rounded,
            iconBackground: OraColors.infoMuted,
            iconColor: OraColors.info,
            onTap: () {
              _closeDrawer();
              context.push(AppRoutes.tiles3dPoc);
            },
          ),
          OraDrawerItem(
            title: 'Settings',
            icon: Icons.settings_rounded,
            iconBackground: OraColors.surfaceElevated,
            iconColor: OraColors.textSecondary,
            onTap: () {
              _closeDrawer();
              context.push(AppRoutes.settings);
            },
          ),
          OraDrawerItem(
            title: 'Help centre',
            icon: Icons.help_outline_rounded,
            iconBackground: OraColors.surfaceElevated,
            iconColor: OraColors.textSecondary,
            onTap: () {
              _closeDrawer();
              context.push(AppRoutes.helpCentre);
            },
          ),
          OraDrawerItem(
            title: 'Log out',
            icon: Icons.logout_rounded,
            iconBackground: OraColors.dangerMuted,
            iconColor: OraColors.danger,
            danger: true,
            onTap: homeState.signingOut ? () {} : _signOut,
          ),
        ],
      ),
      body: IndexedStack(
        index: _page.index,
        children: [
          PassengerHomeView(
            state: homeState,
            avatarData: sessionProfile?.avatarData,
            profileDisplayName: sessionProfile?.displayName,
            onOpenDrawer: _openDrawer,
            onRetryProfile: vm.loadProfile,
            onRequestRideEntry: _openRideRequest,
            onOpenProfile: _openProfile,
          ),
          RideHistoryView(
            active: _page == PassengerShellPage.rides,
            onOpenDrawer: _openDrawer,
          ),
        ],
      ),
    );
  }
}
