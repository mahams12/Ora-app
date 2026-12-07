import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_elevation.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_bottom_sheet.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../app/theme/widgets/ora_section_header.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';
import '../../../presentation/widgets/marketplace_status.dart';

/// STEP 6 — rental bookings for both roles:
///   role 'customer' → "My stays" (request history + cancel)
///   role 'vendor'   → "Rental bookings" inbox (accept/decline/confirm/
///                     complete/cancel on their own listings)
class RentalBookingsView extends ConsumerStatefulWidget {
  const RentalBookingsView({required this.role, super.key});

  final String role; // 'customer' | 'vendor'

  @override
  ConsumerState<RentalBookingsView> createState() => _RentalBookingsViewState();
}

class _RentalBookingsViewState extends ConsumerState<RentalBookingsView> {
  String? _statusFilter;

  static const _filters = <(String?, String)>[
    (null, 'All'),
    ('requested', 'Requested'),
    ('accepted', 'Accepted'),
    ('confirmed', 'Confirmed'),
    ('completed', 'Completed'),
    ('cancelled', 'Cancelled'),
    ('declined', 'Declined'),
  ];

  @override
  Widget build(BuildContext context) {
    final query = RentalBookingsQuery(role: widget.role, status: _statusFilter);
    final bookings = ref.watch(rentalBookingsProvider(query));
    final isVendor = widget.role == 'vendor';
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(
        title: Text(isVendor ? 'Rental bookings' : 'My stays'),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            children: [
              SizedBox(
                height: 46,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.md,
                    vertical: OraSpacing.xs,
                  ),
                  children: [
                    for (final (value, label) in _filters) ...[
                      _FilterChip(
                        label: label,
                        selected: _statusFilter == value,
                        onTap: () => setState(() => _statusFilter = value),
                      ),
                      const SizedBox(width: OraSpacing.xs),
                    ],
                  ],
                ),
              ),
              Expanded(
                child: bookings.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (error, _) => _ErrorBody(
                    message: ref
                        .read(failureMapperProvider)
                        .fromException(error)
                        .userMessage,
                    onRetry: () => ref.invalidate(rentalBookingsProvider(query)),
                  ),
                  data: (items) => RefreshIndicator(
                    color: OraColors.gold,
                    onRefresh: () async =>
                        ref.invalidate(rentalBookingsProvider(query)),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: EdgeInsets.fromLTRB(
                        Responsive.horizontalPadding(context),
                        OraSpacing.xs,
                        Responsive.horizontalPadding(context),
                        OraSpacing.xl,
                      ),
                      children: [
                        if (items.isEmpty)
                          _EmptyBookings(isVendor: isVendor)
                        else
                          for (final booking in items) ...[
                            _RentalBookingCard(
                              booking: booking,
                              isVendor: isVendor,
                            ),
                            const SizedBox(height: OraSpacing.sm),
                          ],
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: const OraModuleBottomBar(),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? OraColors.primary : OraColors.onPhoto,
      borderRadius: BorderRadius.circular(OraRadius.pill),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.pill),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: OraSpacing.sm,
            vertical: OraSpacing.xxs,
          ),
          child: Text(
            label,
            style: OraTypography.caption(
              selected ? Colors.white : OraColors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}

class _EmptyBookings extends StatelessWidget {
  const _EmptyBookings({required this.isVendor});

  final bool isVendor;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: OraSpacing.xl),
      child: Column(
        children: [
          const Icon(
            Icons.calendar_month_outlined,
            size: 40,
            color: OraColors.gold,
          ),
          const SizedBox(height: OraSpacing.sm),
          Text(
            isVendor ? 'No bookings yet' : 'No stays yet',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            isVendor
                ? 'Booking requests on your live listings appear here.'
                : 'Your booking requests and confirmed stays appear here.',
            textAlign: TextAlign.center,
            style: OraTypography.caption(OraColors.textMuted),
          ),
        ],
      ),
    );
  }
}

class _ErrorBody extends StatelessWidget {
  const _ErrorBody({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            message,
            textAlign: TextAlign.center,
            style: OraTypography.body(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.md),
          OraButton(label: 'Retry', onPressed: onRetry),
        ],
      ),
    );
  }
}

class _RentalBookingCard extends StatelessWidget {
  const _RentalBookingCard({required this.booking, required this.isVendor});

  final RentalBooking booking;
  final bool isVendor;

  @override
  Widget build(BuildContext context) {
    final b = booking;
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.onPhoto,
        borderRadius: BorderRadius.circular(OraRadius.card),
        boxShadow: OraElevation.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  b.listingTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
              ),
              StatusPill(status: b.status, booking: true),
            ],
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            isVendor ? 'Guest: ${b.guestName}' : b.city,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: OraTypography.caption(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            b.stayLabel,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: OraTypography.caption(OraColors.textMuted),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            b.priceSnapshot.totalLabel,
            style: OraTypography.label(OraColors.goldDeep),
          ),
          if (b.guestNote != null && b.guestNote!.isNotEmpty) ...[
            const SizedBox(height: OraSpacing.xxs),
            Text(
              '“${b.guestNote}”',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ],
          const SizedBox(height: OraSpacing.sm),
          OraButton(
            label: 'View & manage',
            onPressed: () => showOraBottomSheet<void>(
              context: context,
              child: RentalBookingActionsSheet(
                booking: booking,
                isVendor: isVendor,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Booking detail + the transitions valid for the actor's role. The
/// server enforces the state machine — invalid moves surface its error.
class RentalBookingActionsSheet extends ConsumerStatefulWidget {
  const RentalBookingActionsSheet({
    required this.booking,
    required this.isVendor,
    super.key,
  });

  final RentalBooking booking;
  final bool isVendor;

  @override
  ConsumerState<RentalBookingActionsSheet> createState() =>
      _RentalBookingActionsSheetState();
}

class _RentalBookingActionsSheetState
    extends ConsumerState<RentalBookingActionsSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _act(String action, {String? note}) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final mutations = ref.read(rentalBookingMutationsProvider);
      if (widget.isVendor) {
        await mutations.vendorAction(widget.booking, action, note: note);
      } else {
        await mutations.customerCancel(widget.booking, note: note);
      }
      if (mounted) Navigator.of(context).pop();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = ref
            .read(failureMapperProvider)
            .fromException(error)
            .userMessage;
      });
    }
  }

  Future<void> _actWithNote(String action, String title) async {
    final controller = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: controller,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'Note (optional)',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (ok == true) {
      await _act(
        action,
        note: controller.text.trim().isEmpty
            ? null
            : controller.text.trim(),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.booking;
    final status = b.status;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OraSectionHeader(
          title: b.listingTitle,
          description:
              '${b.stayLabel} · ${b.priceSnapshot.totalLabel} '
              '(${b.priceSnapshot.rateLabel})',
        ),
        if (b.guestNote != null && b.guestNote!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: OraSpacing.xxs),
            child: Text(
              '“${b.guestNote}”',
              style: OraTypography.caption(OraColors.textSecondary),
            ),
          ),
        const SizedBox(height: OraSpacing.sm),
        _Timeline(history: b.statusHistory),
        const SizedBox(height: OraSpacing.md),
        if (widget.isVendor) ...[
          if (status == 'requested') ...[
            ListTile(
              leading: const Icon(Icons.check_circle_outline),
              title: const Text('Accept request'),
              subtitle: const Text('Guest is notified; confirm next'),
              onTap: _busy ? null : () => _act('accept'),
            ),
            ListTile(
              leading: const Icon(Icons.close_rounded),
              title: const Text('Decline request'),
              onTap: _busy
                  ? null
                  : () => _actWithNote('decline', 'Decline this request'),
            ),
          ],
          if (status == 'accepted') ...[
            ListTile(
              leading: const Icon(Icons.event_available_outlined),
              title: const Text('Confirm booking'),
              subtitle: const Text('Locks these nights — cannot overlap'),
              onTap: _busy ? null : () => _act('confirm'),
            ),
            ListTile(
              leading: const Icon(Icons.close_rounded),
              title: const Text('Decline request'),
              onTap: _busy
                  ? null
                  : () => _actWithNote('decline', 'Decline this request'),
            ),
          ],
          if (status == 'confirmed') ...[
            ListTile(
              leading: const Icon(Icons.done_all_rounded),
              title: const Text('Mark completed'),
              subtitle: const Text('Stay finished; nights are released'),
              onTap: _busy ? null : () => _act('complete'),
            ),
            ListTile(
              leading: const Icon(Icons.cancel_outlined),
              title: const Text('Cancel booking'),
              subtitle: const Text('Releases the booked nights'),
              onTap: _busy
                  ? null
                  : () => _actWithNote('cancel', 'Cancel this booking'),
            ),
          ],
          if (status == 'requested' || status == 'accepted')
            ListTile(
              leading: const Icon(Icons.cancel_outlined),
              title: const Text('Cancel request'),
              onTap: _busy
                  ? null
                  : () => _actWithNote('cancel', 'Cancel this request'),
            ),
        ] else ...[
          if (status == 'requested' ||
              status == 'accepted' ||
              status == 'confirmed')
            ListTile(
              leading: const Icon(Icons.cancel_outlined),
              title: Text(
                'Cancel ${status == 'confirmed' ? 'booking' : 'request'}',
              ),
              subtitle: const Text('Releases any reserved nights'),
              onTap: _busy
                  ? null
                  : () => _actWithNote('cancel', 'Cancel this stay'),
            ),
          if (status == 'requested')
            Padding(
              padding: const EdgeInsets.symmetric(vertical: OraSpacing.xxs),
              child: Text(
                'Waiting for the host — requests expire 72 hours after '
                'they are sent.',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ),
        ],
        if (b.isTerminal)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: OraSpacing.sm),
            child: Text(
              'This stay is ${status.replaceAll('_', ' ')} — no further actions.',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ),
        if (_error != null) ...[
          const SizedBox(height: OraSpacing.sm),
          Text(_error!, style: OraTypography.caption(OraColors.danger)),
        ],
        if (_busy) ...[
          const SizedBox(height: OraSpacing.sm),
          const LinearProgressIndicator(),
        ],
        const SizedBox(height: OraSpacing.sm),
        OraButton(
          label: 'Close',
          variant: OraButtonVariant.secondary,
          onPressed: () => Navigator.of(context).pop(),
        ),
      ],
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.history});

  final List<BookingStatusEvent> history;

  @override
  Widget build(BuildContext context) {
    if (history.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final e in history)
          Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.xxs),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 3),
                  child: Icon(
                    Icons.circle,
                    size: 6,
                    color: OraColors.gold,
                  ),
                ),
                const SizedBox(width: OraSpacing.xs),
                Expanded(
                  child: Text(
                    '${e.status.replaceAll('_', ' ')}'
                    '${e.note != null ? ' — ${e.note}' : ''}'
                    ' · ${_fmt(e.at)}',
                    style: OraTypography.caption(OraColors.textMuted),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  String _fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';
}
