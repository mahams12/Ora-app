import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../core/utils/responsive.dart';
import '../../../ride/domain/entities/ride.dart';
import '../../../ride/domain/models/ride_category_option.dart';
import '../../../ride/presentation/history/ride_history_display.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card.dart';
import '../../../ride/presentation/widgets/ride_card/ride_card_assets.dart';
import '../../domain/driver_earnings_summary.dart';
import '../driver_display.dart';
import '../open_ride_display.dart';
import '../view_models/driver_assigned_rides_view_model.dart';
import '../view_models/driver_my_offers_view_model.dart';
import 'driver_open_rides_view.dart';
import '../widgets/driver_ui_kit.dart';

/// Driver "Jobs" — Requests / Offers / Active / Delivered tabs.
/// Requests embeds the open-requests feed (DriverOpenRidesView); Offers,
/// Active and Delivered bucket the server ride list (GET /v1/rides).
/// Client-side bucketing only; nothing is fabricated.
class DriverAssignedRidesView extends ConsumerStatefulWidget {
  const DriverAssignedRidesView({
    super.key,
    this.active = false,
    this.ridePathFor = AppRoutes.driverRidePath,
    this.jobSingular = 'ride',
    this.jobPlural = 'rides',
    this.requestsInfoText =
        'Available ride requests from Ora\'s servers for approved drivers.',
    this.requestsSheetTitle = 'New Ride Request',
    this.requestsOfferLabel = 'Passenger Offer',
    this.requestsInvitesSectionLabel = 'Ride requests for you',
    this.requestsServiceTypeOptions = rideHistoryServiceTypes,
    this.requestsCategoryOptions = kRideCategoryOptions,
    this.requestsFocusNonce = 0,
  });

  final bool active;

  /// Detail-route builder — logistics partners push their own shell-scoped
  /// delivery detail route.
  final String Function(String rideId) ridePathFor;

  /// Empty-state nouns — 'ride(s)' for drivers, 'delivery/deliveries' for
  /// logistics.
  final String jobSingular;
  final String jobPlural;

  /// Requests-tab copy/filter overrides forwarded to the embedded
  /// DriverOpenRidesView — the logistics shell passes cargo-scoped values.
  final String requestsInfoText;
  final String requestsSheetTitle;
  final String requestsOfferLabel;
  final String requestsInvitesSectionLabel;
  final List<String> requestsServiceTypeOptions;
  final List<RideCategoryOption> requestsCategoryOptions;

  /// Bumped by the shell whenever an entry point asks for the Requests tab
  /// (drawer "requests", home tile, bell, deep link). Each increment jumps
  /// back to Requests even if another tab was left selected.
  final int requestsFocusNonce;

  @override
  ConsumerState<DriverAssignedRidesView> createState() =>
      _DriverAssignedRidesViewState();
}

enum _BookingTab { requests, offers, active, delivered }

class _DriverAssignedRidesViewState
    extends ConsumerState<DriverAssignedRidesView>
    with WidgetsBindingObserver {
  bool _initialLoadRequested = false;
  _BookingTab _tab = _BookingTab.requests;

  /// Tabs mount lazily on first visit, then stay alive in the IndexedStack
  /// so feed state, scroll position and polling survive tab switches.
  final Set<_BookingTab> _mountedTabs = {_BookingTab.requests};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _maybeLoadInitial();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didUpdateWidget(DriverAssignedRidesView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) {
      _maybeLoadInitial();
    }
    if (widget.requestsFocusNonce != oldWidget.requestsFocusNonce) {
      setState(() {
        _tab = _BookingTab.requests;
        _mountedTabs.add(_tab);
      });
    }
  }

  /// Battery guard — jobs + offers lists pause their bounded loops while
  /// backgrounded and resync once on resume (covers stale post-restore
  /// screens without an FCM dependency).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final jobs = ref.read(driverAssignedRidesViewModelProvider.notifier);
    final myOffers = ref.read(driverMyOffersViewModelProvider.notifier);
    switch (state) {
      case AppLifecycleState.resumed:
        jobs.resumePolling();
        myOffers.resumePolling();
      case AppLifecycleState.inactive:
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        jobs.pausePolling();
        myOffers.pausePolling();
    }
  }

  void _maybeLoadInitial() {
    if (!widget.active || _initialLoadRequested) return;
    _initialLoadRequested = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref.read(driverAssignedRidesViewModelProvider.notifier).loadInitial();
    });
  }

  bool _isCompleted(Ride ride) => isDriverEarningsCompletedState(ride.state);

  bool _isActive(Ride ride) =>
      !_isCompleted(ride) && !isDriverJobTerminalState(ride.state);

  List<Ride> _bucket(_BookingTab tab, List<Ride> rides) => switch (tab) {
    _BookingTab.active => rides.where(_isActive).toList(),
    _BookingTab.delivered => rides.where(_isCompleted).toList(),
    _ => const [],
  };

  Widget _tabPane(
    _BookingTab tab,
    DriverAssignedRidesUiState state,
    DriverAssignedRidesViewModel vm,
    double padding,
  ) {
    switch (tab) {
      case _BookingTab.requests:
        return DriverOpenRidesView(
          active: widget.active,
          infoText: widget.requestsInfoText,
          sheetTitle: widget.requestsSheetTitle,
          offerLabel: widget.requestsOfferLabel,
          invitesSectionLabel: widget.requestsInvitesSectionLabel,
          serviceTypeOptions: widget.requestsServiceTypeOptions,
          categoryOptions: widget.requestsCategoryOptions,
        );
      case _BookingTab.offers:
        return _OffersGivenPane(
          jobSingular: widget.jobSingular,
          ridePathFor: widget.ridePathFor,
        );
      case _BookingTab.active:
      case _BookingTab.delivered:
        return _AssignedPane(
          state: state,
          delivered: tab == _BookingTab.delivered,
          rides: _bucket(tab, state.rides),
          jobSingular: widget.jobSingular,
          jobPlural: widget.jobPlural,
          ridePathFor: widget.ridePathFor,
          onLoadMore: vm.loadMore,
          onRefresh: vm.refresh,
          onRetry: vm.retry,
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.active && !_initialLoadRequested) {
      return const SizedBox.expand();
    }

    final state = ref.watch(driverAssignedRidesViewModelProvider);
    final vm = ref.read(driverAssignedRidesViewModelProvider.notifier);
    final padding = Responsive.horizontalPadding(context);
    final activeCount = state.rides.where(_isActive).length;

    return SafeArea(
      top: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: EdgeInsets.fromLTRB(
              padding,
              OraSpacing.sm,
              padding,
              OraSpacing.sm,
            ),
            child: DriverSegmentedTabs(
              tabs: [
                'Requests',
                'Offers',
                'Active ($activeCount)',
                'Delivered',
              ],
              selectedIndex: _tab.index,
              onSelected: (i) => setState(() {
                _tab = _BookingTab.values[i];
                _mountedTabs.add(_tab);
              }),
            ),
          ),
          if (state.errorMessage != null)
            Padding(
              padding: EdgeInsets.symmetric(horizontal: padding),
              child: Text(
                state.errorMessage!,
                style: OraTypography.caption(OraColors.dangerForeground),
              ),
            ),
          Expanded(
            child: IndexedStack(
              index: _tab.index,
              children: [
                for (final tab in _BookingTab.values)
                  _mountedTabs.contains(tab)
                      ? _tabPane(tab, state, vm, padding)
                      : const SizedBox.expand(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AssignedPane extends StatelessWidget {
  const _AssignedPane({
    required this.state,
    required this.delivered,
    required this.rides,
    required this.jobSingular,
    required this.jobPlural,
    required this.ridePathFor,
    required this.onLoadMore,
    required this.onRefresh,
    required this.onRetry,
  });

  final DriverAssignedRidesUiState state;
  final bool delivered;
  final List<Ride> rides;
  final String jobSingular;
  final String jobPlural;
  final String Function(String rideId) ridePathFor;
  final Future<void> Function() onLoadMore;
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final padding = Responsive.horizontalPadding(context);

    if (state.phase == DriverAssignedRidesPhase.initialLoading) {
      return const Center(
        child: OraLoadingIndicator(message: 'Loading rides…'),
      );
    }

    if (state.phase == DriverAssignedRidesPhase.fatalError) {
      return OraErrorState(
        title: 'Couldn’t load rides',
        message: state.errorMessage ?? 'Something went wrong.',
        onRetry: onRetry,
      );
    }

    if (rides.isEmpty) {
      return RefreshIndicator(
        color: OraColors.primary,
        onRefresh: onRefresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.all(padding),
          children: [
            SizedBox(height: MediaQuery.sizeOf(context).height * 0.12),
            OraEmptyState(
              title: delivered
                  ? 'No delivered $jobPlural'
                  : 'No active $jobPlural',
              message: delivered
                  ? '${jobPlural[0].toUpperCase()}${jobPlural.substring(1)} '
                        'you complete will appear here from the server.'
                  : 'When you are assigned to a $jobSingular, it will appear '
                        'here from the server.',
              icon: Icons.assignment_outlined,
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: OraColors.primary,
      onRefresh: onRefresh,
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        cacheExtent: 480,
        padding: EdgeInsets.fromLTRB(
          padding,
          OraSpacing.sm,
          padding,
          OraSpacing.xxl,
        ),
        itemCount: rides.length + 1,
        itemBuilder: (context, index) {
          if (index < rides.length) {
            final ride = rides[index];
            return Padding(
              padding: const EdgeInsets.only(bottom: OraSpacing.sm),
              child: _BookingCard(
                ride: ride,
                onTap: () => context.push(ridePathFor(ride.rideId)),
              ),
            );
          }
          return _PaginationFooter(state: state, onLoadMore: onLoadMore);
        },
      ),
    );
  }
}

/// Booking card — 3D car art, route, date, fare + status pill.
class _BookingCard extends StatelessWidget {
  const _BookingCard({required this.ride, required this.onTap});

  final Ride ride;
  final VoidCallback onTap;

  String? _bookedAt() {
    for (final iso in [ride.createdAt, ride.updatedAt]) {
      final parsed = DateTime.tryParse(iso);
      if (parsed != null) return _formatBookingDate(parsed.toLocal());
    }
    return null;
  }

  static const _months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  static String _formatBookingDate(DateTime d) {
    final day = d.day;
    final month = _months[d.month - 1];
    final hour12 = d.hour % 12 == 0 ? 12 : d.hour % 12;
    final minute = d.minute.toString().padLeft(2, '0');
    final period = d.hour < 12 ? 'AM' : 'PM';
    return '$day $month, $hour12:$minute $period';
  }

  @override
  Widget build(BuildContext context) {
    final completed = isDriverEarningsCompletedState(ride.state);
    final cancelled = ride.state.toUpperCase() == 'CANCELLED';
    final fare = formatMinorFare(
      ride.agreedFareMinor ?? ride.driverPayoutMinor,
      ride.agreedFareCurrency ?? ride.payoutCurrency,
    );
    final pickup = rideCardLocationLabel(ride.pickup);
    final destination = rideCardLocationLabel(ride.destination);
    final bookedAt = _bookedAt();

    return OraCard(
      onTap: onTap,
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: OraColors.primaryMuted,
                  borderRadius: BorderRadius.circular(OraRadius.sm),
                ),
                alignment: Alignment.center,
                child: const RideCardAssetImage(
                  assetPath: RideCardAssets.carWhite,
                  width: 34,
                  height: 24,
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$pickup → $destination',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.bodyEmphasis(
                        OraColors.textPrimary,
                      ).copyWith(fontSize: 14),
                    ),
                    if (bookedAt != null)
                      Text(
                        bookedAt,
                        style: OraTypography.caption(
                          OraColors.textMuted,
                        ).copyWith(fontSize: 11.5),
                      ),
                  ],
                ),
              ),
              if (fare != null)
                Text(
                  fare,
                  style: OraTypography.bodyEmphasis(
                    OraColors.textPrimary,
                  ).copyWith(fontSize: 14),
                ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              _BookingStatusPill(
                ride: ride,
                completed: completed,
                cancelled: cancelled,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BookingStatusPill extends StatelessWidget {
  const _BookingStatusPill({
    required this.ride,
    required this.completed,
    required this.cancelled,
  });

  final Ride ride;
  final bool completed;
  final bool cancelled;

  @override
  Widget build(BuildContext context) {
    final (label, bg, fg) = completed
        ? ('Completed', OraColors.successSurface, OraColors.successForeground)
        : cancelled || isDriverJobTerminalState(ride.state)
        ? (
            driverJobTitle(ride.state, courier: ride.isDelivery),
            OraColors.errorSurface,
            OraColors.dangerForeground,
          )
        : (
            driverJobTitle(ride.state, courier: ride.isDelivery),
            OraColors.primaryMuted,
            OraColors.goldDeep,
          );
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(OraRadius.pill),
      ),
      child: Text(
        label,
        style: OraTypography.caption(
          fg,
        ).copyWith(fontSize: 11, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class _PaginationFooter extends StatelessWidget {
  const _PaginationFooter({required this.state, required this.onLoadMore});

  final DriverAssignedRidesUiState state;
  final Future<void> Function() onLoadMore;

  @override
  Widget build(BuildContext context) {
    if (state.paginationError != null) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: Column(
          children: [
            Text(
              state.paginationError!,
              textAlign: TextAlign.center,
              style: OraTypography.caption(OraColors.dangerForeground),
            ),
            const SizedBox(height: OraSpacing.sm),
            OraButton(
              label: 'Retry load more',
              variant: OraButtonVariant.outline,
              onPressed: onLoadMore,
            ),
          ],
        ),
      );
    }

    if (state.isLoadingMore) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: OraSpacing.lg),
        child: Center(child: OraLoadingIndicator()),
      );
    }

    if (state.hasMore) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: OraButton(
          label: 'Load more',
          variant: OraButtonVariant.outline,
          onPressed: state.canLoadMore ? onLoadMore : null,
        ),
      );
    }

    if (state.rides.isNotEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: OraSpacing.md),
        child: Text(
          'End of list from server',
          textAlign: TextAlign.center,
          style: OraTypography.caption(OraColors.textMuted),
        ),
      );
    }

    return const SizedBox.shrink();
  }
}

/// Offers Given — every offer the partner submitted, newest first, with
/// live status (pending / expired / not selected / withdrawn) and the
/// send-offer-again action while the request is still open. Selected
/// offers disappear from here once assigned — the delivery itself then
/// lives in Active, so nothing is duplicated across sections.
class _OffersGivenPane extends ConsumerStatefulWidget {
  const _OffersGivenPane({required this.jobSingular, required this.ridePathFor});

  final String jobSingular;
  final String Function(String rideId) ridePathFor;

  @override
  ConsumerState<_OffersGivenPane> createState() => _OffersGivenPaneState();
}

class _OffersGivenPaneState extends ConsumerState<_OffersGivenPane> {
  bool _initialLoadRequested = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _initialLoadRequested) return;
      _initialLoadRequested = true;
      ref.read(driverMyOffersViewModelProvider.notifier).loadInitial();
    });
  }

  /// Re-offer on a still-open request — the embedded ride projection is the
  /// same shape as open discovery, so the standard offer sheet handles the
  /// submission through the normal offer pipeline.
  Future<void> _reoffer(OpenRide ride) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: OraColors.surfaceElevated,
      builder: (context) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: OpenRideOfferSheet(
            ride: ride,
            sheetTitle: 'Send offer again',
            offerLabel: 'Customer Offer',
          ),
        );
      },
    );
    if (!mounted) return;
    unawaited(ref.read(driverMyOffersViewModelProvider.notifier).refresh());
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(driverMyOffersViewModelProvider);
    final vm = ref.read(driverMyOffersViewModelProvider.notifier);
    final padding = Responsive.horizontalPadding(context);

    if (state.phase == DriverMyOffersPhase.initialLoading) {
      return const Center(
        child: OraLoadingIndicator(message: 'Loading offers…'),
      );
    }
    if (state.phase == DriverMyOffersPhase.fatalError) {
      return OraErrorState(
        title: 'Couldn’t load offers',
        message: state.errorMessage ?? 'Something went wrong.',
        onRetry: vm.loadInitial,
      );
    }

    // Visibility rules live on the entity: cancelled requests are removed
    // outright (never shown as 'expired'), and selected-and-assigned offers
    // move to Active — nothing duplicates across sections.
    final entries = state.entries
        .where((entry) => entry.visibleInOffersGiven)
        .toList();

    if (entries.isEmpty) {
      return RefreshIndicator(
        color: OraColors.primary,
        onRefresh: vm.refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.all(padding),
          children: [
            SizedBox(height: MediaQuery.sizeOf(context).height * 0.12),
            OraEmptyState(
              title: 'No offers yet',
              message:
                  'Offers you send on ${widget.jobSingular} requests will '
                  'appear here from the server with their live status.',
              icon: Icons.local_offer_outlined,
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: OraColors.primary,
      onRefresh: vm.refresh,
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: EdgeInsets.fromLTRB(
          padding,
          OraSpacing.sm,
          padding,
          OraSpacing.xxl,
        ),
        itemCount: entries.length,
        itemBuilder: (context, index) {
          final entry = entries[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.sm),
            child: _OfferGivenCard(
              entry: entry,
              jobSingular: widget.jobSingular,
              onReoffer: entry.canReoffer && entry.ride != null
                  ? () => _reoffer(entry.ride!)
                  : null,
            ),
          );
        },
      ),
    );
  }
}

class _OfferGivenCard extends StatelessWidget {
  const _OfferGivenCard({
    required this.entry,
    required this.jobSingular,
    this.onReoffer,
  });

  final DriverOfferEntry entry;
  final String jobSingular;
  final VoidCallback? onReoffer;

  (String, Color, Color) _statusStyle() {
    final status = entry.offer.status.toUpperCase();
    if (status == 'PENDING') {
      return ('Pending', OraColors.primaryMuted, OraColors.goldDeep);
    }
    if (status == 'EXPIRED') {
      return entry.rideOpen
          ? ('Expired — request still open', OraColors.errorSurface, OraColors.dangerForeground)
          : ('Expired', OraColors.errorSurface, OraColors.dangerForeground);
    }
    if (status == 'SUPERSEDED') {
      // The customer picked a different offer — the system-level rejection
      // signal. When the request is somehow still open and unassigned the
      // card offers send-offer-again via canReoffer.
      return ('Rejected', OraColors.errorSurface, OraColors.dangerForeground);
    }
    if (status == 'WITHDRAWN') {
      return ('Withdrawn', OraColors.surfaceElevated, OraColors.textMuted);
    }
    if (status == 'SELECTED') {
      return ('Selected', OraColors.successSurface, OraColors.successForeground);
    }
    return (status, OraColors.surfaceElevated, OraColors.textMuted);
  }

  @override
  Widget build(BuildContext context) {
    final ride = entry.ride;
    final pickup = ride == null ? 'Pickup' : openRideLocationLabel(ride.pickup, fallback: 'Pickup');
    final destination = ride == null
        ? 'Destination'
        : openRideLocationLabel(ride.destination, fallback: 'Destination');
    final amount = formatOpenRideFareMinor(entry.offer.amountMinor);
    final (label, bg, fg) = _statusStyle();

    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '$pickup → $destination',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.bodyEmphasis(
                    OraColors.textPrimary,
                  ).copyWith(fontSize: 14),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Text(
                amount,
                style: OraTypography.bodyEmphasis(
                  OraColors.textPrimary,
                ).copyWith(fontSize: 14),
              ),
            ],
          ),
          if (ride != null) ...[
            const SizedBox(height: OraSpacing.xxs),
            Text(
              '${historyServiceTypeLabel(ride.serviceType)} · '
              '${anyCategoryById(ride.category)?.name ?? ride.category}',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
          const SizedBox(height: OraSpacing.sm),
          Wrap(
            spacing: OraSpacing.sm,
            runSpacing: OraSpacing.xs,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: bg,
                  borderRadius: BorderRadius.circular(OraRadius.pill),
                ),
                child: Text(
                  label,
                  style: OraTypography.caption(
                    fg,
                  ).copyWith(fontSize: 11, fontWeight: FontWeight.w700),
                ),
              ),
              if (onReoffer != null)
                OraButton(
                  label: 'Send offer again',
                  expand: false,
                  onPressed: onReoffer,
                ),
            ],
          ),
        ],
      ),
    );
  }
}
