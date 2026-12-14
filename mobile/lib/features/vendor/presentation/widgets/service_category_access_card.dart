import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_elevation.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/ora_bottom_sheet.dart';
import '../../../../app/theme/widgets/ora_button.dart';
import '../../../marketplace/catalogue/catalogue_models.dart';
import '../../../marketplace/catalogue/catalogue_provider.dart';
import '../../../marketplace/data/services_models.dart';
import '../../../marketplace/data/services_providers.dart';

/// Approved-category summary + the additional-category request flow.
/// Category access is admin-granted: registration approves the initial set,
/// everything beyond that needs its own request the admin approves or
/// rejects independently.
class ServiceCategoryAccessCard extends ConsumerWidget {
  const ServiceCategoryAccessCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(serviceVendorStatusProvider);
    final requests = ref.watch(myCategoryRequestsProvider);
    final catalogue = ref.watch(catalogueProvider).value;
    if (catalogue == null) return const SizedBox.shrink();

    final approved = <String>[
      for (final id
          in (status.valueOrNull?['approvedCategories'] as List<dynamic>? ??
              const []))
        id as String,
    ];
    final pendingIds = <String>{
      for (final req
          in requests.valueOrNull ?? const <ServiceCategoryRequest>[])
        if (req.status == 'pending') ...req.categoryIds,
    };

    String nameOf(String id) =>
        catalogue.serviceCategory(id)?.name ?? id;

    return Container(
      padding: const EdgeInsets.all(OraSpacing.md),
      decoration: BoxDecoration(
        color: OraColors.onPhoto,
        borderRadius: BorderRadius.circular(OraRadius.card),
        boxShadow: OraElevation.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Category access',
            style: OraTypography.title(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          if (approved.isEmpty && pendingIds.isEmpty)
            Text(
              'No approved categories yet.',
              style: OraTypography.caption(OraColors.textMuted),
            )
          else ...[
            for (final id in approved)
              _CategoryStatusRow(
                name: nameOf(id),
                icon: Icons.check_circle_rounded,
                iconColor: OraColors.successForeground,
                statusLabel: 'Approved',
                statusColor: OraColors.successForeground,
              ),
            for (final id in pendingIds)
              _CategoryStatusRow(
                name: nameOf(id),
                icon: Icons.schedule_rounded,
                iconColor: OraColors.warningForeground,
                statusLabel: 'Pending review',
                statusColor: OraColors.warningForeground,
              ),
          ],
        ],
      ),
    );
  }

}

/// One category row: a status icon that reads at a glance, the human
/// category name, and an explicit right-aligned status label — the pill
/// pile this replaces left vendors guessing which colour meant what.
class _CategoryStatusRow extends StatelessWidget {
  const _CategoryStatusRow({
    required this.name,
    required this.icon,
    required this.iconColor,
    required this.statusLabel,
    required this.statusColor,
  });

  final String name;
  final IconData icon;
  final Color iconColor;
  final String statusLabel;
  final Color statusColor;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: OraSpacing.xxs),
      child: Row(
        children: [
          Icon(icon, size: 18, color: iconColor),
          const SizedBox(width: OraSpacing.xs),
          Expanded(
            child: Text(
              name,
              style: OraTypography.body(OraColors.textPrimary),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          Text(
            statusLabel,
            style: OraTypography.caption(statusColor),
          ),
        ],
      ),
    );
  }
}

/// Opens the category-request sheet from anywhere on the vendor home —
/// the hero's top-right + shortcut uses this; [alreadyCovered] hides
/// categories the vendor already has or has requested.
Future<void> showServiceCategoryRequestSheet(
  BuildContext context, {
  required Set<String> alreadyCovered,
}) {
  return showOraBottomSheet<void>(
    context: context,
    child: _CategoryRequestSheet(alreadyCovered: alreadyCovered),
  );
}

class _CategoryRequestSheet extends ConsumerStatefulWidget {
  const _CategoryRequestSheet({required this.alreadyCovered});

  final Set<String> alreadyCovered;

  @override
  ConsumerState<_CategoryRequestSheet> createState() =>
      _CategoryRequestSheetState();
}

class _CategoryRequestSheetState
    extends ConsumerState<_CategoryRequestSheet> {
  final Set<String> _selected = {};
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    if (_busy || _selected.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(serviceMutationsProvider)
          .requestCategoryAccess(_selected.toList());
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Category request sent — the admin will review it.',
          ),
        ),
      );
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
    final catalogue = ref.watch(catalogueProvider).value;
    final available = [
      for (final c in catalogue?.services ?? const <ServiceCategory>[])
        if (!widget.alreadyCovered.contains(c.id)) c,
    ];
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Request category access',
          style: OraTypography.title(OraColors.textPrimary),
        ),
        const SizedBox(height: OraSpacing.xxs),
        Text(
          'You can post in a category once the admin approves access.',
          style: OraTypography.caption(OraColors.textMuted),
        ),
        const SizedBox(height: OraSpacing.sm),
        if (available.isEmpty)
          Text(
            'Every catalogue category is already approved or pending.',
            style: OraTypography.caption(OraColors.textMuted),
          )
        else
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xxs,
            children: [
              for (final c in available)
                FilterChip(
                  label: Text(c.name),
                  selected: _selected.contains(c.id),
                  onSelected: _busy
                      ? null
                      : (selected) => setState(() {
                          if (selected) {
                            _selected.add(c.id);
                          } else {
                            _selected.remove(c.id);
                          }
                        }),
                ),
            ],
          ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: OraSpacing.xs),
            child: Text(
              _error!,
              style: OraTypography.caption(OraColors.danger),
            ),
          ),
        const SizedBox(height: OraSpacing.md),
        OraButton(
          label: _busy ? 'Sending…' : 'Send request',
          isLoading: _busy,
          onPressed: _busy || _selected.isEmpty ? null : _submit,
        ),
      ],
    );
  }
}
