import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_bottom_sheet.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../app/theme/widgets/ora_section_header.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';

/// Rental booking-request composer — check-in/out, guests and a live
/// price estimate. The server recomputes nights/total and enforces the
/// night-lock overlap guard; this estimate is display-only.
Future<void> showRentalBookingSheet(
  BuildContext context,
  MarketplaceListing listing,
) {
  return showOraBottomSheet<void>(
    context: context,
    child: RentalBookingSheet(listing: listing),
  );
}

class RentalBookingSheet extends ConsumerStatefulWidget {
  const RentalBookingSheet({required this.listing, super.key});

  final MarketplaceListing listing;

  @override
  ConsumerState<RentalBookingSheet> createState() =>
      _RentalBookingSheetState();
}

class _RentalBookingSheetState extends ConsumerState<RentalBookingSheet> {
  final _noteController = TextEditingController();
  DateTime? _checkIn;
  DateTime? _checkOut;
  int _guests = 1;
  bool _busy = false;
  String? _error;

  int get _maxGuests {
    final v = widget.listing.details['maxGuests'];
    if (v is num && v > 0) return v.toInt();
    if (v is String) return int.tryParse(v) ?? 20;
    return 20;
  }

  int get _nights =>
      _checkIn == null || _checkOut == null
          ? 0
          : _checkOut!.difference(_checkIn!).inDays;

  bool get _isMonthly =>
      widget.listing.priceUnit.toLowerCase().contains('month');

  /// Display-only estimate — mirrors the server's unit math.
  int get _estimatedTotal {
    if (_nights <= 0) return 0;
    final units = _isMonthly ? ((_nights + 29) ~/ 30) : _nights;
    return units * widget.listing.price;
  }

  String _fmt(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  DateTime? _tryParse(String s) => DateTime.tryParse(s);

  Future<void> _pick({required bool checkOut}) async {
    final booked = ref
            .read(rentalAvailabilityProvider(widget.listing.listingId))
            .value ??
        const <String>[];
    final bookedDays = booked.map(_tryParse).whereType<DateTime>().toSet();
    final now = DateTime.now();
    final first = checkOut && _checkIn != null
        ? _checkIn!.add(const Duration(days: 1))
        : now;
    final value = await showDatePicker(
      context: context,
      initialDate:
          checkOut && _checkIn != null ? _checkIn!.add(const Duration(days: 1)) : now,
      firstDate: first,
      lastDate: DateTime(now.year + 2),
      selectableDayPredicate: (day) =>
          !bookedDays.contains(DateTime(day.year, day.month, day.day)),
    );
    if (value == null || !mounted) return;
    final d = DateTime(value.year, value.month, value.day);
    setState(() {
      if (checkOut) {
        _checkOut = d;
      } else {
        _checkIn = d;
        if (_checkOut != null && !_checkOut!.isAfter(d)) _checkOut = null;
      }
      _error = null;
    });
  }

  static String _formatRupees(int v) {
    final s = v.toString();
    final b = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      final fromEnd = s.length - i;
      b.write(s[i]);
      if (fromEnd > 1 && (fromEnd - 1) % 3 == 0) b.write(',');
    }
    return b.toString();
  }

  Future<void> _submit() async {
    if (_busy) return;
    if (_checkIn == null || _checkOut == null) {
      setState(() => _error = 'Pick your check-in and check-out dates.');
      return;
    }
    if (!_checkOut!.isAfter(_checkIn!)) {
      setState(() => _error = 'Check-out must be after check-in.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final booking = await ref
          .read(rentalBookingMutationsProvider)
          .request(
            listingId: widget.listing.listingId,
            checkIn: _fmt(_checkIn!),
            checkOut: _fmt(_checkOut!),
            guests: _guests,
            note: _noteController.text.trim().isEmpty
                ? null
                : _noteController.text.trim(),
          );
      if (!mounted) return;
      Navigator.of(context).pop();
      await showOraBottomSheet<void>(
        context: context,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OraSectionHeader(
              title: 'Booking request sent',
              description:
                  '${booking.listingTitle} · ${booking.stayLabel} · '
                  '${booking.priceSnapshot.totalLabel}. The host has 72 '
                  'hours to respond — track it under My bookings.',
            ),
            const SizedBox(height: OraSpacing.lg),
            OraButton(
              label: 'Done',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      );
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

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final availability =
        ref.watch(rentalAvailabilityProvider(widget.listing.listingId));
    final bookedCount = availability.value?.length ?? 0;
    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OraSectionHeader(
              title: 'Request to book',
              description:
                  '${widget.listing.title} · ${widget.listing.priceLabel} · '
                  '${widget.listing.location}',
            ),
            const SizedBox(height: OraSpacing.md),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busy ? null : () => _pick(checkOut: false),
                    icon: const Icon(Icons.login_rounded),
                    label: Text(
                      _checkIn == null ? 'Check-in' : _fmt(_checkIn!),
                    ),
                  ),
                ),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busy || _checkIn == null
                        ? null
                        : () => _pick(checkOut: true),
                    icon: const Icon(Icons.logout_rounded),
                    label: Text(
                      _checkOut == null ? 'Check-out' : _fmt(_checkOut!),
                    ),
                  ),
                ),
              ],
            ),
            if (bookedCount > 0) ...[
              const SizedBox(height: OraSpacing.xxs),
              Text(
                '$bookedCount nights are already booked and unavailable.',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ],
            const SizedBox(height: OraSpacing.sm),
            Row(
              children: [
                Text('Guests', style: OraTypography.label(OraColors.textPrimary)),
                const Spacer(),
                IconButton(
                  onPressed:
                      _busy || _guests <= 1 ? null : () => setState(() => _guests--),
                  icon: const Icon(Icons.remove_circle_outline),
                ),
                Text(
                  '$_guests',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                IconButton(
                  onPressed: _busy || _guests >= _maxGuests
                      ? null
                      : () => setState(() => _guests++),
                  icon: const Icon(Icons.add_circle_outline),
                ),
                Text('max $_maxGuests',
                    style: OraTypography.caption(OraColors.textMuted)),
              ],
            ),
            if (_nights > 0) ...[
              const SizedBox(height: OraSpacing.xxs),
              Container(
                padding: const EdgeInsets.all(OraSpacing.sm),
                decoration: BoxDecoration(
                  color: OraColors.surfaceElevated,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        '$_nights nights'
                        '${_isMonthly ? ' ≈ ${(_nights + 29) ~/ 30} months' : ''}'
                        ' · $_guests guests',
                        style: OraTypography.caption(OraColors.textSecondary),
                      ),
                    ),
                    Text(
                      '≈ Rs ${_formatRupees(_estimatedTotal)}',
                      style: OraTypography.bodyEmphasis(OraColors.goldDeep),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: OraSpacing.sm),
            TextField(
              controller: _noteController,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Note for the host (optional)',
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: OraSpacing.sm),
              Text(_error!, style: OraTypography.caption(OraColors.danger)),
            ],
            const SizedBox(height: OraSpacing.md),
            OraButton(
              label: _busy ? 'Sending…' : 'Send booking request',
              onPressed: _busy ? null : _submit,
            ),
            const SizedBox(height: OraSpacing.sm),
          ],
        ),
      ),
    );
  }
}
