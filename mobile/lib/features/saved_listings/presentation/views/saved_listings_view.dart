import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../marketplace/data/marketplace_providers.dart';
import '../../../marketplace/rental/presentation/views/rental_property_detail_view.dart';
import '../../../marketplace/shared/widgets/ora_listing_image.dart';
import '../../domain/saved_listing.dart';
import '../view_models/saved_listings_view_model.dart';

/// Sidebar "Saved" destination — every hearted rental + service listing in
/// one place. Tap a card to reopen its detail; Select enables multi-delete
/// (incl. select-all).
class SavedListingsView extends ConsumerStatefulWidget {
  const SavedListingsView({super.key});

  @override
  ConsumerState<SavedListingsView> createState() => _SavedListingsViewState();
}

class _SavedListingsViewState extends ConsumerState<SavedListingsView> {
  /// null = All. Pills mirror the mockup: All / Rentals / Services.
  SavedListingKind? _filter;
  var _selecting = false;
  final _selected = <String>{};
  var _opening = false;

  List<SavedListing> _visible(List<SavedListing> items) => [
        for (final e in items)
          if (_filter == null || e.kind == _filter) e,
      ];

  Future<void> _open(SavedListing entry) async {
    if (_opening) return;
    if (entry.kind == SavedListingKind.service) {
      await context.push(
        '/services/listing/${Uri.encodeComponent(entry.listingId)}',
      );
      return;
    }
    setState(() => _opening = true);
    try {
      final api = ref.read(marketplaceApiProvider);
      final ctx = ref.read(apiClientProvider).newContext();
      final listing = await api.getPublishedListing(
        listingId: entry.listingId,
        type: 'rental',
        context: ctx,
      );
      if (!mounted) return;
      openVendorRentalProperty(context, listing);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('This listing is no longer available.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  Future<void> _deleteSelected() async {
    final count = _selected.length;
    if (count == 0) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Remove saved listings?'),
        content: Text('Remove $count saved item${count == 1 ? '' : 's'}?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(d).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(d).pop(true),
            child: const Text('Remove'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final keys = Set.of(_selected);
    setState(() {
      _selecting = false;
      _selected.clear();
    });
    await ref.read(savedListingsProvider.notifier).removeKeys(keys);
  }

  @override
  Widget build(BuildContext context) {
    final data = ref.watch(savedListingsProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: OraColors.textPrimary,
        title: Text(
          'Saved',
          style: OraTypography.title(OraColors.textPrimary),
        ),
        actions: [
          if (_selecting)
            TextButton(
              onPressed: () {
                final items = _visible(data.valueOrNull ?? const []);
                setState(() {
                  if (_selected.length == items.length) {
                    _selected.clear();
                  } else {
                    _selected
                      ..clear()
                      ..addAll(items.map((e) => e.key));
                  }
                });
              },
              child: const Text('Select all'),
            ),
          TextButton(
            onPressed: () => setState(() {
              _selecting = !_selecting;
              _selected.clear();
            }),
            child: Text(_selecting ? 'Cancel' : 'Select'),
          ),
        ],
      ),
      bottomNavigationBar: _selecting
          ? SafeArea(
              minimum: const EdgeInsets.all(OraSpacing.md),
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: OraColors.danger,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: _selected.isEmpty ? null : _deleteSelected,
                icon: const Icon(Icons.delete_outline_rounded),
                label: Text(
                  _selected.isEmpty
                      ? 'Delete'
                      : 'Delete (${_selected.length})',
                ),
              ),
            )
          : null,
      body: data.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Text(
            ref
                .read(failureMapperProvider)
                .fromException(error)
                .userMessage,
            style: OraTypography.body(OraColors.textSecondary),
          ),
        ),
        data: (items) {
          final visible = _visible(items);
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  OraSpacing.md,
                  OraSpacing.xs,
                  OraSpacing.md,
                  OraSpacing.sm,
                ),
                child: Row(
                  children: [
                    _Pill(
                      label: 'All',
                      selected: _filter == null,
                      onTap: () => setState(() => _filter = null),
                    ),
                    const SizedBox(width: OraSpacing.xs),
                    _Pill(
                      label: 'Rentals',
                      selected: _filter == SavedListingKind.rental,
                      onTap: () => setState(
                        () => _filter = SavedListingKind.rental,
                      ),
                    ),
                    const SizedBox(width: OraSpacing.xs),
                    _Pill(
                      label: 'Services',
                      selected: _filter == SavedListingKind.service,
                      onTap: () => setState(
                        () => _filter = SavedListingKind.service,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: visible.isEmpty
                    ? const _EmptyState()
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(
                          OraSpacing.md,
                          0,
                          OraSpacing.md,
                          OraSpacing.xl,
                        ),
                        itemCount: visible.length,
                        itemBuilder: (context, index) {
                          final entry = visible[index];
                          return _SavedCard(
                            entry: entry,
                            selecting: _selecting,
                            selected: _selected.contains(entry.key),
                            busy: _opening,
                            onTap: () {
                              if (_selecting) {
                                setState(() => _selected.contains(entry.key)
                                    ? _selected.remove(entry.key)
                                    : _selected.add(entry.key));
                              } else {
                                unawaited(_open(entry));
                              }
                            },
                            onUnsave: () => ref
                                .read(savedListingsProvider.notifier)
                                .removeKeys({entry.key}),
                          );
                        },
                      ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({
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
      color: selected ? OraColors.primary : OraColors.surfaceElevated,
      borderRadius: BorderRadius.circular(OraRadius.pill),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.pill),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: OraSpacing.md,
            vertical: OraSpacing.xs,
          ),
          child: Text(
            label,
            style: OraTypography.label(
              selected ? Colors.white : OraColors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}

class _SavedCard extends StatelessWidget {
  const _SavedCard({
    required this.entry,
    required this.selecting,
    required this.selected,
    required this.busy,
    required this.onTap,
    required this.onUnsave,
  });

  final SavedListing entry;
  final bool selecting;
  final bool selected;
  final bool busy;
  final VoidCallback onTap;
  final VoidCallback onUnsave;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: OraSpacing.sm),
      color: OraColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(OraRadius.card),
        side: BorderSide(
          color: selected ? OraColors.primary : OraColors.border,
          width: selected ? 1.5 : 1,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.card),
        onTap: busy ? null : onTap,
        child: Padding(
          padding: const EdgeInsets.all(OraSpacing.sm),
          child: Row(
            children: [
              if (selecting)
                Padding(
                  padding: const EdgeInsets.only(right: OraSpacing.sm),
                  child: Icon(
                    selected
                        ? Icons.check_circle_rounded
                        : Icons.radio_button_off_rounded,
                    color: selected ? OraColors.primary : OraColors.textMuted,
                  ),
                ),
              ClipRRect(
                borderRadius: BorderRadius.circular(OraRadius.input),
                child: SizedBox(
                  width: 64,
                  height: 64,
                  child: entry.imageSource != null
                      ? OraListingImage(
                          source: entry.imageSource,
                          fit: BoxFit.cover,
                        )
                      : const DecoratedBox(
                          decoration: BoxDecoration(
                            color: OraColors.surfaceElevated,
                          ),
                          child: Icon(
                            Icons.home_work_outlined,
                            color: OraColors.goldSoft,
                          ),
                        ),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: entry.kind == SavedListingKind.rental
                            ? OraColors.primaryMuted
                            : OraColors.successSurface,
                        borderRadius: BorderRadius.circular(OraRadius.pill),
                      ),
                      child: Text(
                        entry.kind == SavedListingKind.rental
                            ? 'RENTAL'
                            : 'SERVICE',
                        style: OraTypography.caption(
                          entry.kind == SavedListingKind.rental
                              ? OraColors.goldDeep
                              : OraColors.successForeground,
                        ).copyWith(
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.8,
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      entry.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.title(OraColors.textPrimary),
                    ),
                    Text(
                      [
                        entry.priceLabel,
                        if (entry.vendorName != null &&
                            entry.vendorName!.isNotEmpty)
                          entry.vendorName!,
                      ].join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                  ],
                ),
              ),
              if (!selecting)
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'Unsave',
                  onPressed: onUnsave,
                  icon: const Icon(
                    Icons.favorite_rounded,
                    color: OraColors.primary,
                    size: 20,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(OraSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.favorite_border_rounded,
              size: 44,
              color: OraColors.goldSoft,
            ),
            const SizedBox(height: OraSpacing.sm),
            Text(
              'Nothing saved yet',
              style: OraTypography.title(OraColors.textPrimary),
            ),
            const SizedBox(height: OraSpacing.xxs),
            Text(
              'Tap the heart on any rental or service listing '
              'and it will show up here.',
              textAlign: TextAlign.center,
              style: OraTypography.body(OraColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}
