/// Ora Move — Previous Requests: the customer's logistics request history.
///
/// Active requests first (realtime-refreshed via FCM nudges + bounded
/// polling), then Cancelled (Renew / Delete actions), then Completed and
/// other terminal history. All data comes from GET /v1/rides server-side
/// passenger history — nothing is fabricated locally.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/widgets.dart';
import '../../../../ride/domain/entities/ride.dart';
import '../../../../ride/presentation/history/ride_history_display.dart';
import '../view_models/logistics_requests_view_model.dart';

class LogisticsRequestsHistoryView extends ConsumerStatefulWidget {
  const LogisticsRequestsHistoryView({super.key});

  @override
  ConsumerState<LogisticsRequestsHistoryView> createState() =>
      _LogisticsRequestsHistoryViewState();
}

class _LogisticsRequestsHistoryViewState
    extends ConsumerState<LogisticsRequestsHistoryView>
    with WidgetsBindingObserver {
  /// 0 = Active, 1 = Cancelled, 2 = Completed — the single-row section tabs.
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Battery guard — the bounded poll pauses while backgrounded and earns
  /// a single catch-up fetch on resume when the window already expired.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final vm = ref.read(logisticsRequestsViewModelProvider.notifier);
    switch (state) {
      case AppLifecycleState.resumed:
        vm.resumePolling();
      case AppLifecycleState.inactive:
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        vm.pausePolling();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(logisticsRequestsViewModelProvider);
    final vm = ref.read(logisticsRequestsViewModelProvider.notifier);

    return Scaffold(
      backgroundColor: OraColors.canvas,
      appBar: AppBar(
        backgroundColor: OraColors.canvas,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: OraColors.textPrimary),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go(AppRoutes.home);
            }
          },
        ),
        title: Text(
          'Previous Requests',
          style: OraTypography.title(OraColors.textPrimary),
        ),
        centerTitle: true,
      ),
      body: switch (state.phase) {
        LogisticsRequestsPhase.initialLoading => const Center(
            child: OraLoadingIndicator(message: 'Loading your requests…'),
          ),
        LogisticsRequestsPhase.fatalError => OraErrorState(
            title: 'Could not load requests',
            message: state.errorMessage ?? 'Something went wrong.',
            onRetry: vm.loadInitial,
          ),
        LogisticsRequestsPhase.empty => _EmptyState(
            onNewRequest: () => context.go(
              AppRoutes.rideRequestUri(service: 'move'),
            ),
          ),
        LogisticsRequestsPhase.ready => RefreshIndicator(
            onRefresh: vm.refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(
                OraSpacing.md,
                OraSpacing.sm,
                OraSpacing.md,
                OraSpacing.xl,
              ),
              children: [
                if (state.errorMessage != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: OraSpacing.sm),
                    child: Text(
                      state.errorMessage!,
                      style: OraTypography.caption(OraColors.danger),
                    ),
                  ),
                _SectionTabRow(
                  activeCount: state.active.length,
                  cancelledCount: state.cancelled.length,
                  completedCount:
                      state.completed.length + state.otherTerminal.length,
                  selected: _tab,
                  onSelect: (tab) => setState(() => _tab = tab),
                ),
                const SizedBox(height: OraSpacing.md),
                if (_tab == 0)
                  _ActiveSection(rides: state.active)
                else if (_tab == 1)
                  _CancelledSection(
                    rides: state.cancelled,
                    deleteInProgress: state.deleteInProgress,
                  )
                else
                  _CompletedSection(
                    rides: [...state.completed, ...state.otherTerminal],
                  ),
              ],
            ),
          ),
      },
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.onNewRequest});

  final VoidCallback onNewRequest;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(OraSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.local_shipping_outlined,
              size: 56,
              color: OraColors.primaryMuted,
            ),
            const SizedBox(height: OraSpacing.md),
            Text(
              'No logistics requests yet',
              style: OraTypography.title(OraColors.textPrimary),
            ),
            const SizedBox(height: OraSpacing.xs),
            Text(
              'Your cargo delivery requests will appear here.',
              style: OraTypography.body(OraColors.textSecondary),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: OraSpacing.lg),
            OraButton(
              label: 'New Request',
              leadingIcon: Icons.add_outlined,
              onPressed: onNewRequest,
            ),
          ],
        ),
      ),
    );
  }
}

String _initialsOf(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
  if (parts.isEmpty) return '?';
  if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
  return (parts.first.substring(0, 1) + parts.elementAt(1).substring(0, 1))
      .toUpperCase();
}

String _cargoTypeLabelOf(Ride ride) {
  final cargo = ride.cargo;
  if (cargo == null) return 'Cargo';
  final type = cargo['cargoType']?.toString();
  if (type == null || type.isEmpty) return 'Cargo';
  return switch (type) {
    'general' => 'General goods',
    'furniture' => 'Furniture',
    'electronics' => 'Electronics',
    'appliances' => 'Appliances',
    'construction' => 'Construction materials',
    'perishable' => 'Perishable goods',
    'documents' => 'Documents',
    _ => 'Other cargo',
  };
}

String? _deliveryTimeLabelOf(Ride ride) {
  final cargo = ride.cargo;
  if (cargo == null) return null;
  final dt = cargo['deliveryTime'];
  if (dt is! Map) return null;
  final preference = dt['preference']?.toString();
  if (preference == null) return null;
  if (preference == 'custom') {
    final raw = dt['customAt']?.toString();
    final at = raw != null ? DateTime.tryParse(raw)?.toLocal() : null;
    if (at == null) return 'Custom time';
    final d = at.day.toString().padLeft(2, '0');
    final m = at.month.toString().padLeft(2, '0');
    final h = at.hour.toString().padLeft(2, '0');
    final min = at.minute.toString().padLeft(2, '0');
    return 'By $d/$m $h:$min';
  }
  return switch (preference) {
    'within_6h' => 'Within 6 hours',
    'within_12h' => 'Within 12 hours',
    'within_24h' => 'Within 24 hours',
    _ => 'As soon as possible',
  };
}

/// Single-row section tabs — Active / Cancelled / Completed, each showing
/// the exact server-side count. Tapping switches the visible section.
class _SectionTabRow extends StatelessWidget {
  const _SectionTabRow({
    required this.activeCount,
    required this.cancelledCount,
    required this.completedCount,
    required this.selected,
    required this.onSelect,
  });

  final int activeCount;
  final int cancelledCount;
  final int completedCount;
  final int selected;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: _SectionTab(
            label: 'Active',
            count: activeCount,
            selected: selected == 0,
            onTap: () => onSelect(0),
          ),
        ),
        const SizedBox(width: OraSpacing.xs),
        Expanded(
          child: _SectionTab(
            label: 'Cancelled',
            count: cancelledCount,
            selected: selected == 1,
            onTap: () => onSelect(1),
          ),
        ),
        const SizedBox(width: OraSpacing.xs),
        Expanded(
          child: _SectionTab(
            label: 'Completed',
            count: completedCount,
            selected: selected == 2,
            onTap: () => onSelect(2),
          ),
        ),
      ],
    );
  }
}

class _SectionTab extends StatelessWidget {
  const _SectionTab({
    required this.label,
    required this.count,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? OraColors.primary : OraColors.surfaceElevated,
      borderRadius: BorderRadius.circular(OraRadius.pill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(OraRadius.pill),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: OraSpacing.xs,
            vertical: OraSpacing.xs,
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              '$label ($count)',
              style: OraTypography.bodyEmphasis(
                selected ? Colors.white : OraColors.textPrimary,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ActiveSection extends StatelessWidget {
  const _ActiveSection({required this.rides});

  final List<Ride> rides;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (rides.isEmpty)
          Text(
            'No active requests right now.',
            style: OraTypography.body(OraColors.textMuted),
          )
        else
          for (final ride in rides) ...[
            _ActiveRequestCard(ride: ride),
            const SizedBox(height: OraSpacing.sm),
          ],
      ],
    );
  }
}

/// Active card — cargo summary + current status + assigned partner details
/// (photo, rating, name, vehicle) when the server has assigned one.
class _ActiveRequestCard extends StatelessWidget {
  const _ActiveRequestCard({required this.ride});

  final Ride ride;

  @override
  Widget build(BuildContext context) {
    final snapshot = ride.assignedDriverSnapshot;
    final driverName = snapshot?['displayName']?.toString();
    final photoUrl = snapshot?['profilePhotoUrl']?.toString();
    final rating = snapshot?['ratingAverage'];
    final ratingCount = snapshot?['ratingCount'];
    final vehicle = snapshot?['vehicle'];
    String? vehicleLabel;
    if (vehicle is Map) {
      final parts = [
        vehicle['make']?.toString(),
        vehicle['model']?.toString(),
      ].where((p) => p != null && p.isNotEmpty).cast<String>().toList();
      if (parts.isNotEmpty) vehicleLabel = parts.join(' ');
      final plate = vehicle['plateNumber']?.toString();
      if (plate != null && plate.isNotEmpty) {
        vehicleLabel = vehicleLabel != null ? '$vehicleLabel · $plate' : plate;
      }
    }

    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: InkWell(
        onTap: () => _open(context),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    _cargoTypeLabelOf(ride),
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.xs,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: OraColors.warningSurface,
                    borderRadius: BorderRadius.circular(OraRadius.pill),
                  ),
                  child: Text(
                    historyRideTitle(ride.state),
                    style: OraTypography.caption(OraColors.warningForeground),
                  ),
                ),
              ],
            ),
            const SizedBox(height: OraSpacing.xs),
            _RouteLine(
              icon: Icons.radio_button_checked,
              color: OraColors.tealBright,
              text: ride.pickup.address ?? 'Pickup',
            ),
            const SizedBox(height: 2),
            _RouteLine(
              icon: Icons.location_on_outlined,
              color: OraColors.primary,
              text: ride.destination.address ?? 'Drop-off',
            ),
            if (_deliveryTimeLabelOf(ride) != null) ...[
              const SizedBox(height: 2),
              _RouteLine(
                icon: Icons.schedule_outlined,
                color: OraColors.textMuted,
                text: 'Pickup: ${_deliveryTimeLabelOf(ride)!}',
              ),
            ],
            if (driverName != null) ...[
              const SizedBox(height: OraSpacing.sm),
              const Divider(height: 1, color: OraColors.border),
              const SizedBox(height: OraSpacing.sm),
              Row(
                children: [
                  OraAvatar(
                    initials: _initialsOf(driverName),
                    avatarData: photoUrl,
                    size: 36,
                  ),
                  const SizedBox(width: OraSpacing.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          driverName,
                          style: OraTypography.bodyEmphasis(
                            OraColors.textPrimary,
                          ),
                        ),
                        if (vehicleLabel != null)
                          Text(
                            vehicleLabel,
                            style: OraTypography.caption(
                              OraColors.textSecondary,
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (rating is num && ratingCount is num && ratingCount > 0)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.star_rounded,
                          size: 16,
                          color: OraColors.primary,
                        ),
                        Text(
                          rating.toStringAsFixed(1),
                          style: OraTypography.caption(OraColors.textPrimary),
                        ),
                      ],
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  void _open(BuildContext context) {
    switch (rideHistoryDestinationFor(ride.state)) {
      case RideHistoryDestination.offers:
        context.push(AppRoutes.offersInboxPath(ride.rideId));
      case RideHistoryDestination.active:
        context.push(AppRoutes.activeRidePath(ride.rideId));
      case RideHistoryDestination.detail:
        context.push(AppRoutes.rideHistoryDetailPath(ride.rideId));
    }
  }
}

class _RouteLine extends StatelessWidget {
  const _RouteLine({
    required this.icon,
    required this.color,
    required this.text,
  });

  final IconData icon;
  final Color color;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: OraSpacing.xs),
        Expanded(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: OraTypography.caption(OraColors.textSecondary),
          ),
        ),
      ],
    );
  }
}

class _CancelledSection extends ConsumerWidget {
  const _CancelledSection({
    required this.rides,
    required this.deleteInProgress,
  });

  final List<Ride> rides;
  final Set<String> deleteInProgress;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (rides.isEmpty)
          Text(
            'No cancelled requests.',
            style: OraTypography.body(OraColors.textMuted),
          )
        else
          for (final ride in rides) ...[
            _CancelledRequestCard(
              ride: ride,
              deleting: deleteInProgress.contains(ride.rideId),
            ),
            const SizedBox(height: OraSpacing.sm),
          ],
      ],
    );
  }
}

class _CancelledRequestCard extends ConsumerWidget {
  const _CancelledRequestCard({required this.ride, required this.deleting});

  final Ride ride;
  final bool deleting;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vm = ref.read(logisticsRequestsViewModelProvider.notifier);
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  _cargoTypeLabelOf(ride),
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
              ),
              Text(
                'Cancelled',
                style: OraTypography.caption(OraColors.danger),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.xs),
          _RouteLine(
            icon: Icons.radio_button_checked,
            color: OraColors.tealBright,
            text: ride.pickup.address ?? 'Pickup',
          ),
          const SizedBox(height: 2),
          _RouteLine(
            icon: Icons.location_on_outlined,
            color: OraColors.primary,
            text: ride.destination.address ?? 'Drop-off',
          ),
          if (ride.cancellationReason != null &&
              ride.cancellationReason!.isNotEmpty) ...[
            const SizedBox(height: 2),
            _RouteLine(
              icon: Icons.info_outline,
              color: OraColors.textMuted,
              text: ride.cancellationReason!,
            ),
          ],
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              Expanded(
                child: OraButton(
                  label: 'Renew Order',
                  variant: OraButtonVariant.outline,
                  leadingIcon: Icons.refresh_outlined,
                  onPressed: deleting
                      ? null
                      : () => context.push(
                          AppRoutes.rideRequestUri(
                            service: 'move',
                            category: ride.category,
                          ) +
                          '&renew=${Uri.encodeComponent(ride.rideId)}',
                        ),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: OraButton(
                  label: deleting ? 'Deleting…' : 'Delete Order',
                  variant: OraButtonVariant.danger,
                  leadingIcon: Icons.delete_outline,
                  isLoading: deleting,
                  onPressed: deleting
                      ? null
                      : () => _confirmDelete(context, vm),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _confirmDelete(
    BuildContext context,
    LogisticsRequestsViewModel vm,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete this request?'),
        content: const Text(
          'The cancelled request will be permanently deleted. This cannot '
          'be undone.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Keep'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Delete permanently'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    final error = await vm.deleteCancelled(ride.rideId);
    if (error != null && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error)),
      );
    }
  }
}

class _CompletedSection extends StatelessWidget {
  const _CompletedSection({required this.rides});

  final List<Ride> rides;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (rides.isEmpty)
          Text(
            'No completed deliveries yet.',
            style: OraTypography.body(OraColors.textMuted),
          )
        else
          for (final ride in rides) ...[
            _CompletedRequestCard(ride: ride),
            const SizedBox(height: OraSpacing.sm),
          ],
      ],
    );
  }
}

class _CompletedRequestCard extends StatelessWidget {
  const _CompletedRequestCard({required this.ride});

  final Ride ride;

  @override
  Widget build(BuildContext context) {
    final fare = formatMinorFare(ride.agreedFareMinor, ride.agreedFareCurrency);
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: InkWell(
        onTap: () =>
            context.push(AppRoutes.rideHistoryDetailPath(ride.rideId)),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _cargoTypeLabelOf(ride),
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                  const SizedBox(height: 2),
                  _RouteLine(
                    icon: Icons.radio_button_checked,
                    color: OraColors.tealBright,
                    text: ride.pickup.address ?? 'Pickup',
                  ),
                  const SizedBox(height: 2),
                  _RouteLine(
                    icon: Icons.location_on_outlined,
                    color: OraColors.primary,
                    text: ride.destination.address ?? 'Drop-off',
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  historyRideTitle(ride.state),
                  style: OraTypography.caption(OraColors.successForeground),
                ),
                if (fare != null)
                  Text(
                    fare,
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                const Icon(
                  Icons.chevron_right,
                  color: OraColors.textMuted,
                  size: 18,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
