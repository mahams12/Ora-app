import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_elevation.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/ora_bottom_sheet.dart';
import '../../../../app/theme/widgets/ora_button.dart';
import '../../../../app/theme/widgets/ora_section_header.dart';
import '../../../../app/di/providers.dart';
import '../../data/marketplace_models.dart';
import '../../data/marketplace_providers.dart';
import 'marketplace_status.dart';

/// Vendor-side listing row: thumbnail, title, status pill, subtitle, price —
/// plus a manage affordance (edit / pause-publish / delete) that calls the
/// marketplace API. Shared by all three vendor dashboards.
class VendorListingManageCard extends ConsumerWidget {
  const VendorListingManageCard({
    required this.listing,
    required this.icon,
    this.subtitle,
    this.onEdit,
    super.key,
  });

  final MarketplaceListing listing;
  final IconData icon;
  final String? subtitle;
  final void Function(MarketplaceListing listing)? onEdit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (statusLabel, statusBg, statusFg) = listingStatusStyle(
      listing.status,
    );
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.onPhoto,
        borderRadius: BorderRadius.circular(OraRadius.card),
        boxShadow: OraElevation.cardShadow,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(OraRadius.sm),
                child: SizedBox(
                  width: 72,
                  height: 72,
                  child: listing.photos.isNotEmpty
                      ? Image(
                          image: MarketplaceListing.photoProvider(
                            listing.photos.first,
                            cacheWidth: 300,
                          ),
                          fit: BoxFit.cover,
                        )
                      : Container(
                          color: OraColors.surfaceElevated,
                          alignment: Alignment.center,
                          child: Icon(icon, color: OraColors.gold),
                        ),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            listing.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: OraTypography.bodyEmphasis(
                              OraColors.textPrimary,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: OraSpacing.xs,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: statusBg,
                            borderRadius: BorderRadius.circular(OraRadius.pill),
                          ),
                          child: Text(
                            statusLabel,
                            style: OraTypography.caption(statusFg).copyWith(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (subtitle != null && subtitle!.isNotEmpty)
                      Text(
                        subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: OraTypography.caption(OraColors.goldDeep),
                      ),
                    Text(
                      listing.location,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                    const SizedBox(height: OraSpacing.xxs),
                    Text(
                      listing.priceLabel,
                      style: OraTypography.label(
                        OraColors.textPrimary,
                      ).copyWith(fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Manage listing',
                icon: const Icon(Icons.more_vert_rounded),
                onPressed: () => _showActions(context, ref),
              ),
            ],
          ),
          // Contact-only marketplace: the availability toggle lives right on
          // the card so vendors can flip it in one tap. Only meaningful for
          // public (active/paused) rental listings — drafts and rejected
          // listings are not customer-visible anyway.
          if (listing.type == 'rental' &&
              (listing.status == 'active' || listing.status == 'paused')) ...[
            const SizedBox(height: OraSpacing.xs),
            _AvailabilityToggle(listing: listing),
          ],
        ],
      ),
    );
  }

  Future<void> _showActions(BuildContext context, WidgetRef ref) async {
    await showOraBottomSheet<void>(
      context: context,
      child: _ManageActionsSheet(listing: listing, onEdit: onEdit),
    );
  }
}

class _ManageActionsSheet extends ConsumerStatefulWidget {
  const _ManageActionsSheet({required this.listing, this.onEdit});

  final MarketplaceListing listing;
  final void Function(MarketplaceListing listing)? onEdit;

  @override
  ConsumerState<_ManageActionsSheet> createState() =>
      _ManageActionsSheetState();
}

class _ManageActionsSheetState extends ConsumerState<_ManageActionsSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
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

  @override
  Widget build(BuildContext context) {
    final listing = widget.listing;
    final mutations = ref.read(listingMutationsProvider);
    // Approve-once lifecycle: suspended listings have no vendor-side status
    // action; drafts publish straight to live (no per-listing review).
    final statusAction = switch (listing.status) {
      'active' || 'published' => (
        icon: Icons.pause_circle_outline,
        label: 'Pause (hide from customers)',
        target: 'paused',
      ),
      'paused' => (
        icon: Icons.play_circle_outline,
        label: 'Publish again',
        target: 'published',
      ),
      'draft' || 'rejected' => (
        icon: Icons.send_rounded,
        label: 'Publish',
        target: 'published',
      ),
      _ => null,
    };
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OraSectionHeader(
          title: listing.title,
          description: 'Manage this listing — changes apply immediately.',
        ),
        const SizedBox(height: OraSpacing.md),
        if (widget.onEdit != null)
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('Edit listing'),
            onTap: _busy
                ? null
                : () {
                    Navigator.of(context).pop();
                    widget.onEdit!(listing);
                  },
          ),
        if (statusAction != null)
          ListTile(
            leading: Icon(statusAction.icon),
            title: Text(statusAction.label),
            onTap: _busy
                ? null
                : () => _run(
                    () => mutations.update(listing, {
                      'status': statusAction.target,
                    }),
                  ),
          ),
        // Vendor-initiated soft delete — confirmed explicitly because it
        // removes the listing from every customer surface at once.
        ListTile(
          leading: const Icon(Icons.delete_outline, color: OraColors.danger),
          title: const Text(
            'Delete listing',
            style: TextStyle(color: OraColors.danger),
          ),
          onTap: _busy
              ? null
              : () async {
                  final confirmed = await showDialog<bool>(
                    context: context,
                    builder: (ctx) => AlertDialog(
                      title: const Text('Delete this listing?'),
                      content: Text(
                        '"${listing.title}" will be removed for customers immediately. This cannot be undone.',
                      ),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(false),
                          child: const Text('Cancel'),
                        ),
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(true),
                          child: const Text(
                            'Delete',
                            style: TextStyle(color: OraColors.danger),
                          ),
                        ),
                      ],
                    ),
                  );
                  if (confirmed == true) {
                    await _run(() => mutations.delete(listing));
                  }
                },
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

/// One-tap availability switch on rental listing cards. Reflects the server
/// value; while the mutation runs the switch disables itself, and failures
/// surface an inline error instead of silently reverting.
class _AvailabilityToggle extends ConsumerStatefulWidget {
  const _AvailabilityToggle({required this.listing});

  final MarketplaceListing listing;

  @override
  ConsumerState<_AvailabilityToggle> createState() =>
      _AvailabilityToggleState();
}

class _AvailabilityToggleState extends ConsumerState<_AvailabilityToggle> {
  bool _busy = false;

  Future<void> _flip(bool value) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await ref
          .read(listingMutationsProvider)
          .setAvailable(widget.listing, value);
    } catch (error) {
      if (!mounted) return;
      final message = ref
          .read(failureMapperProvider)
          .fromException(error)
          .userMessage;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(message)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final available = widget.listing.available;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: OraSpacing.xs,
        vertical: 2,
      ),
      decoration: BoxDecoration(
        color: available
            ? OraColors.primary.withValues(alpha: 0.08)
            : OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.sm),
      ),
      child: Row(
        children: [
          Icon(
            available
                ? Icons.check_circle_outline_rounded
                : Icons.pause_circle_outline_rounded,
            size: 16,
            color: available ? OraColors.primary : OraColors.textMuted,
          ),
          const SizedBox(width: OraSpacing.xs),
          Expanded(
            child: Text(
              available ? 'Available' : 'Unavailable',
              style: OraTypography.caption(
                available ? OraColors.textPrimary : OraColors.textMuted,
              ).copyWith(fontWeight: FontWeight.w700),
            ),
          ),
          SizedBox(
            height: 28,
            child: Switch.adaptive(
              value: available,
              onChanged: _busy ? null : _flip,
              activeThumbColor: OraColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}
