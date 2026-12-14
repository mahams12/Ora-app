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
import '../../../data/marketplace_models.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';

/// Vendor-side services listing row — status pill (incl. the moderated-edit
/// "edit pending" badge), price, and manage actions (edit / pause / resume /
/// delete) against the independent services API. Never shares state or
/// mutations with the legacy marketplace stack.
class ServiceListingManageCard extends ConsumerWidget {
  const ServiceListingManageCard({
    required this.listing,
    this.subtitle,
    this.onEdit,
    super.key,
  });

  final ServiceListing listing;
  final String? subtitle;
  final void Function(ServiceListing listing)? onEdit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (statusLabel, statusBg, statusFg) = _statusStyle(listing);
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
                  child: listing.images.isNotEmpty
                      ? Image(
                          image: MarketplaceListing.photoProvider(
                            listing.images.first,
                            cacheWidth: 300,
                          ),
                          fit: BoxFit.cover,
                        )
                      : Container(
                          color: OraColors.surfaceElevated,
                          alignment: Alignment.center,
                          child: const Icon(
                            Icons.handyman_rounded,
                            color: OraColors.gold,
                          ),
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
                      listing.city,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                    const SizedBox(height: OraSpacing.xxs),
                    Text(
                      'PKR ${listing.priceRupees} / ${listing.priceUnit}',
                      style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                    ),
                  ],
                ),
              ),
              IconButton(
                icon: const Icon(Icons.more_vert, color: OraColors.textMuted),
                onPressed: () => _showActions(context, ref),
              ),
            ],
          ),
          if (listing.hasPendingEdit)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xs),
              child: Row(
                children: [
                  const Icon(
                    Icons.pending_actions_rounded,
                    size: 14,
                    color: OraColors.warning,
                  ),
                  const SizedBox(width: OraSpacing.xxs),
                  Expanded(
                    child: Text(
                      'Edit awaiting admin review — customers see the '
                      'approved version.',
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                  ),
                ],
              ),
            ),
          if (listing.editRejectionReason != null)
            Padding(
              padding: const EdgeInsets.only(top: OraSpacing.xs),
              child: Row(
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    size: 14,
                    color: OraColors.danger,
                  ),
                  const SizedBox(width: OraSpacing.xxs),
                  Expanded(
                    child: Text(
                      'Edit rejected: ${listing.editRejectionReason}',
                      style: OraTypography.caption(OraColors.danger),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  (String, Color, Color) _statusStyle(ServiceListing l) {
    if (l.status == 'active' && l.hasPendingEdit) {
      return ('EDIT PENDING', OraColors.warningSurface, OraColors.warningForeground);
    }
    return switch (l.status) {
      'active' => ('ACTIVE', OraColors.successSurface, OraColors.successForeground),
      'paused' => ('PAUSED', OraColors.surfaceElevated, OraColors.textSecondary),
      'draft' => ('DRAFT', OraColors.surfaceElevated, OraColors.textSecondary),
      'rejected' => ('REJECTED', OraColors.dangerMuted, OraColors.dangerForeground),
      'suspended' => ('SUSPENDED', OraColors.dangerMuted, OraColors.dangerForeground),
      'removed' => ('REMOVED', OraColors.dangerMuted, OraColors.dangerForeground),
      'pending_review' => ('IN REVIEW', OraColors.warningSurface, OraColors.warningForeground),
      _ => (l.status.toUpperCase(), OraColors.surfaceElevated, OraColors.textSecondary),
    };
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

  final ServiceListing listing;
  final void Function(ServiceListing listing)? onEdit;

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
        _error = ref
            .read(failureMapperProvider)
            .fromException(error)
            .userMessage;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final listing = widget.listing;
    final mutations = ref.read(serviceMutationsProvider);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OraSectionHeader(title: listing.title),
        const SizedBox(height: OraSpacing.sm),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.xs),
            child: Text(
              _error!,
              style: OraTypography.caption(OraColors.danger),
            ),
          ),
        if (widget.onEdit != null &&
            listing.status != 'removed' &&
            listing.status != 'suspended')
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('Edit'),
            subtitle: listing.status == 'active' || listing.status == 'paused'
                ? const Text('Edits are reviewed before going live')
                : null,
            onTap: _busy
                ? null
                : () {
                    Navigator.of(context).pop();
                    widget.onEdit!(listing);
                  },
          ),
        if (listing.status == 'draft' || listing.status == 'rejected')
          ListTile(
            leading: const Icon(Icons.publish_rounded),
            title: const Text('Publish'),
            onTap: _busy
                ? null
                : () => _run(() async {
                    await mutations.submit(listing.listingId);
                  }),
          ),
        if (listing.status == 'active')
          ListTile(
            leading: const Icon(Icons.pause_circle_outline_rounded),
            title: const Text('Pause'),
            subtitle: const Text('Hidden from customers until resumed'),
            onTap: _busy
                ? null
                : () => _run(() async {
                    await mutations.pause(listing.listingId);
                  }),
          ),
        if (listing.status == 'paused')
          ListTile(
            leading: const Icon(Icons.play_circle_outline_rounded),
            title: const Text('Resume'),
            onTap: _busy
                ? null
                : () => _run(() async {
                    await mutations.unpause(listing.listingId);
                  }),
          ),
        if (listing.status != 'removed')
          ListTile(
            leading: const Icon(Icons.delete_outline, color: OraColors.danger),
            title: const Text(
              'Delete',
              style: TextStyle(color: OraColors.danger),
            ),
            onTap: _busy
                ? null
                : () => _run(() async {
                    await mutations.deleteListing(listing.listingId);
                  }),
          ),
        if (_busy)
          const Padding(
            padding: EdgeInsets.all(OraSpacing.sm),
            child: Center(child: CircularProgressIndicator()),
          ),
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
