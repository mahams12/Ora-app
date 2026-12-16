import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/ora_motion.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../app/di/providers.dart';
import '../../../../core/storage/form_draft_store.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../marketplace/catalogue/catalogue_models.dart';
import '../../../marketplace/catalogue/catalogue_provider.dart';
import '../../../marketplace/shared/widgets/ora_map_location_picker.dart';
import '../../../marketplace/data/listing_photo_codec.dart';
import '../../../marketplace/data/marketplace_models.dart';
import '../../../marketplace/data/services_models.dart';
import '../../../marketplace/data/services_providers.dart';
import '../../../wallet/partner_wallet.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../registration/widgets/registration_scaffold.dart'
    show RegOption, showRegOptions;
import '../widgets/vendor_ui_kit.dart';

/// Backend accepts exactly: job, hour, day, visit, month.
const _priceUnits = <String, String>{
  'Per Job': 'job',
  'Per Visit': 'visit',
  'Per Hour': 'hour',
  'Per Day': 'day',
  'Per Month': 'month',
};

String _unitLabelFor(String canonical) => _priceUnits.entries
    .firstWhere(
      (e) => e.value == canonical,
      orElse: () => _priceUnits.entries.first,
    )
    .key;

const _featureOptions = [
  (label: 'On-site Service', icon: Icons.build_rounded),
  (label: 'Express Service', icon: Icons.bolt_rounded),
  (label: 'Warranty', icon: Icons.verified_user_rounded),
  (label: 'Parts Included', icon: Icons.settings_rounded),
  (label: 'Emergency', icon: Icons.emergency_rounded),
  (label: 'Same Day', icon: Icons.today_rounded),
  (label: 'Trained Staff', icon: Icons.groups_rounded),
  (label: '24/7 Support', icon: Icons.headset_mic_rounded),
];

const _maxPhotos = 6;
const _minPhotos = 1;

/// "Post a Service" — the vendor publishing form for the independent
/// services marketplace (/v1/marketplace/services/*). New listings publish
/// directly as active; edits of live listings are moderated (pendingEdit)
/// while the approved version stays visible to customers. Both publish and
/// edit charge the configured services listing fee server-side.
class VendorPostServiceView extends ConsumerStatefulWidget {
  const VendorPostServiceView({super.key, this.existing});

  final ServiceListing? existing;

  @override
  ConsumerState<VendorPostServiceView> createState() =>
      _VendorPostServiceViewState();
}

class _VendorPostServiceViewState extends ConsumerState<VendorPostServiceView> {
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _locationController = TextEditingController();
  double? _pickedLat;
  double? _pickedLng;
  final _priceController = TextEditingController();
  final _timingController = TextEditingController();
  final Map<String, String> _errors = {};

  ServiceCategory? _category;
  ServiceSubcategory? _subcategory;
  String _priceUnit = _priceUnits.keys.first;
  DateTime? _availableFrom;
  DateTime? _availableTo;
  final Set<String> _features = {};
  final List<XFile> _photos = [];
  final List<String> _existingPhotos = [];
  bool _submitting = false;
  String? _progress;

  bool get _isEdit => widget.existing != null;

  // ── Draft autosave (new posts only) ────────────────────────────────
  // Backs up the in-progress form so an accidental back-nav or app kill
  // doesn't wipe a half-written listing. Cleared on successful submit.
  static const _draftKey = 'service_post';
  Timer? _draftSaveTimer;
  bool _draftCleared = false;
  String? _pendingDraftCategoryId;
  String? _pendingDraftSubcategoryId;
  bool _draftRestoreNotified = false;

  // Visual top-to-bottom order of validatable fields — drives both the
  // SnackBar summary ordering and which field scrolls into view first.
  static const _validationOrder = [
    'title',
    'description',
    'category',
    'subcategory',
    'location',
    'price',
    'availability',
    'photos',
  ];

  static const _fieldLabels = {
    'title': 'service title',
    'description': 'description',
    'category': 'category',
    'subcategory': 'subcategory',
    'location': 'service location',
    'price': 'price',
    'availability': 'availability dates',
    'photos': 'at least one photo',
  };

  final Map<String, GlobalKey> _fieldKeys = {
    for (final f in _validationOrder) f: GlobalKey(),
  };

  /// Validation feedback (Fix: silent-submit). The post button lives at
  /// the bottom of a long scrolling form — errors far up the form made it
  /// look dead. Now: keyboard closes, a SnackBar names every missing/
  /// invalid field, and the first invalid field scrolls into view.
  void _revealValidationErrors() {
    FocusScope.of(context).unfocus();
    final invalid = [
      for (final f in _validationOrder)
        if (_errors.containsKey(f)) f,
    ];
    if (invalid.isEmpty) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            'Please complete: '
            '${invalid.map((f) => _fieldLabels[f] ?? f).join(', ')}',
          ),
          duration: const Duration(seconds: 3),
        ),
      );
    // Let the keyboard close before measuring — otherwise the target is
    // scrolled against a viewport that is still shrinking.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final target = _fieldKeys[invalid.first]?.currentContext;
      if (target == null) return;
      Scrollable.ensureVisible(
        target,
        alignment: 0.15,
        duration: OraMotion.fade,
        curve: OraMotion.standard,
      );
    });
  }

  @override
  void initState() {
    super.initState();
    for (final c in [
      _titleController,
      _descriptionController,
      _locationController,
      _priceController,
      _timingController,
    ]) {
      c.addListener(_scheduleDraftSave);
    }
    if (!_isEdit) _restoreDraft();
    // Structural edits (photo picks, category, dates, features) don't fire
    // controller listeners — this periodic net catches them even if the
    // vendor gets killed mid-flow.
    _draftSaveTimer = Timer.periodic(
      const Duration(seconds: 3),
      (_) => _saveDraft(),
    );
    final existing = widget.existing;
    if (existing == null) return;
    _titleController.text = existing.title;
    _descriptionController.text = existing.description;
    _locationController.text = existing.city;
    _priceController.text = existing.priceRupees.toString();
    _priceUnit = _unitLabelFor(existing.priceUnit);
    _timingController.text = existing.timing ?? '';
    _features.addAll(existing.features);
    _existingPhotos.addAll(existing.images);
    _availableFrom = DateTime.tryParse(existing.availableFrom ?? '');
    _availableTo = DateTime.tryParse(existing.availableTo ?? '');
    final catalogue = ref.read(catalogueProvider).value;
    _category = catalogue?.serviceCategory(existing.categoryId);
    if (_category != null) {
      for (final sub in _category!.subcategories) {
        if (sub.id == existing.subcategoryId) _subcategory = sub;
      }
    }
  }

  @override
  void dispose() {
    _draftSaveTimer?.cancel();
    _debounceSave?.cancel();
    // Last-chance capture — covers the accidental back-nav case where the
    // debounce never fired. Skipped after a successful submit cleared it.
    if (!_isEdit && !_draftCleared) _saveDraft();
    _titleController.dispose();
    _descriptionController.dispose();
    _locationController.dispose();
    _priceController.dispose();
    _timingController.dispose();
    super.dispose();
  }

  Timer? _debounceSave;

  void _scheduleDraftSave() {
    if (_isEdit || _draftCleared) return;
    _debounceSave?.cancel();
    _debounceSave = Timer(const Duration(milliseconds: 500), _saveDraft);
  }

  Map<String, dynamic> _draftSnapshot() => {
        'title': _titleController.text,
        'description': _descriptionController.text,
        'location': _locationController.text,
        'price': _priceController.text,
        'timing': _timingController.text,
        'priceUnit': _priceUnit,
        'categoryId': _category?.id ?? _pendingDraftCategoryId,
        'subcategoryId': _subcategory?.id ?? _pendingDraftSubcategoryId,
        'features': _features.toList(),
        'availableFrom': _availableFrom?.toIso8601String(),
        'availableTo': _availableTo?.toIso8601String(),
        'lat': _pickedLat,
        'lng': _pickedLng,
        'photoPaths': _photos.map((f) => f.path).toList(),
      };

  void _saveDraft() {
    if (_isEdit || _draftCleared) return;
    final snap = _draftSnapshot();
    final empty = (snap['title'] as String).trim().isEmpty &&
        (snap['description'] as String).trim().isEmpty &&
        (snap['photoPaths'] as List).isEmpty;
    if (empty) return; // nothing worth restoring — don't litter storage
    FormDraftStore.save(_draftKey, snap);
  }

  Future<void> _restoreDraft() async {
    final draft = await FormDraftStore.load(_draftKey);
    if (draft == null || !mounted || _isEdit) return;
    setState(() {
      _titleController.text = draft['title'] as String? ?? '';
      _descriptionController.text = draft['description'] as String? ?? '';
      _locationController.text = draft['location'] as String? ?? '';
      _priceController.text = draft['price'] as String? ?? '';
      _timingController.text = draft['timing'] as String? ?? '';
      if (draft['priceUnit'] is String &&
          _priceUnits.containsKey(draft['priceUnit'])) {
        _priceUnit = draft['priceUnit'] as String;
      }
      _pendingDraftCategoryId = draft['categoryId'] as String?;
      _pendingDraftSubcategoryId = draft['subcategoryId'] as String?;
      if (draft['features'] is List) {
        _features.addAll((draft['features'] as List).whereType<String>());
      }
      _availableFrom = DateTime.tryParse(draft['availableFrom'] as String? ?? '');
      _availableTo = DateTime.tryParse(draft['availableTo'] as String? ?? '');
      _pickedLat = (draft['lat'] as num?)?.toDouble();
      _pickedLng = (draft['lng'] as num?)?.toDouble();
      // Photo paths survive in the picker cache most of the time — restore
      // only the ones the OS hasn't cleaned out yet.
      if (draft['photoPaths'] is List) {
        for (final path in (draft['photoPaths'] as List).whereType<String>()) {
          if (File(path).existsSync()) _photos.add(XFile(path));
        }
      }
    });
  }

  /// Category/subcategory objects resolve once the catalogue finishes
  /// loading — the draft only carries their ids.
  void _resolveDraftCategory(MarketplaceCatalogue? catalogue) {
    if (catalogue == null || _pendingDraftSubcategoryId == null) return;
    final cat = catalogue.serviceCategory(_pendingDraftCategoryId ?? '');
    if (cat != null) {
      _category = cat;
      for (final sub in cat.subcategories) {
        if (sub.id == _pendingDraftSubcategoryId) _subcategory = sub;
      }
    }
    _pendingDraftCategoryId = null;
    _pendingDraftSubcategoryId = null;
    if (!_draftRestoreNotified) {
      _draftRestoreNotified = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Draft restored — pick up where you left off.'),
            duration: Duration(seconds: 2),
          ),
        );
      });
    }
  }

  void _clearError(String field) => setState(() => _errors.remove(field));

  bool _validate() {
    _errors.clear();
    if (_titleController.text.trim().length < 3) {
      _errors['title'] = 'Enter a service title.';
    }
    if (_descriptionController.text.trim().length < 10) {
      _errors['description'] = 'Describe your service (min 10 characters).';
    }
    if (_category == null) {
      _errors['category'] = 'Select a category.';
    }
    if (_subcategory == null) {
      _errors['subcategory'] = 'Select a subcategory.';
    }
    if (_locationController.text.trim().length < 3) {
      _errors['location'] = 'Enter your coverage area.';
    }
    final price = int.tryParse(_priceController.text.replaceAll(',', ''));
    if (price == null || price <= 0) {
      _errors['price'] = 'Enter a valid price.';
    }
    if (_availableFrom == null || _availableTo == null) {
      _errors['availability'] = 'Pick availability dates.';
    }
    if (_photos.length + _existingPhotos.length < _minPhotos) {
      _errors['photos'] = 'Add at least $_minPhotos photo.';
    }
    setState(() {});
    return _errors.isEmpty;
  }

  Future<void> _pickLocationOnMap() async {
    final picked = await showOraMapLocationPicker(
      context,
      initialLat: _pickedLat,
      initialLng: _pickedLng,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _pickedLat = picked.lat;
      _pickedLng = picked.lng;
      if (picked.label.isNotEmpty) {
        _locationController.text = picked.label;
      }
      _errors.remove('location');
    });
  }

  Future<void> _pickCategory() async {
    final catalogue = ref.read(catalogueProvider).value;
    if (catalogue == null || catalogue.services.isEmpty) return;
    // Category access is admin-granted: the picker offers only the
    // provider's approved categories (plus the listing's current one when
    // editing, so a valid form never becomes unpickable).
    final status = ref.read(serviceVendorStatusProvider).value;
    final approved = <String>{
      for (final id
          in (status?['approvedCategories'] as List<dynamic>? ?? const []))
        id as String,
    };
    final selectable = [
      for (final c in catalogue.services)
        if (approved.contains(c.id) || c.id == _category?.id) c,
    ];
    if (selectable.isEmpty) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text(
              'No approved categories yet — they unlock when the admin '
              'approves your registration or a category request.',
            ),
            duration: Duration(seconds: 4),
          ),
        );
      return;
    }
    final picked = await showRegOptions(
      context,
      title: 'Service category',
      options: [for (final c in selectable) RegOption(c.name)],
      selected: _category?.name,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _category = selectable.firstWhere((c) => c.name == picked);
      _subcategory = null;
      _errors
        ..remove('category')
        ..remove('subcategory');
    });
  }

  Future<void> _pickSubcategory() async {
    final category = _category;
    if (category == null) {
      setState(() => _errors['category'] = 'Pick a category first.');
      return;
    }
    final picked = await showRegOptions(
      context,
      title: 'Subcategory',
      options: [for (final s in category.subcategories) RegOption(s.name)],
      selected: _subcategory?.name,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _subcategory = category.subcategories.firstWhere((s) => s.name == picked);
      _errors.remove('subcategory');
    });
  }

  Future<void> _pickUnit() async {
    final picked = await showRegOptions(
      context,
      title: 'Price unit',
      options: [for (final u in _priceUnits.keys) RegOption(u)],
      selected: _priceUnit,
    );
    if (picked == null || !mounted) return;
    setState(() => _priceUnit = picked);
  }

  Future<void> _pickDate({required bool from}) async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: from ? (_availableFrom ?? now) : (_availableTo ?? now),
      firstDate: now.subtract(const Duration(days: 1)),
      lastDate: now.add(const Duration(days: 365 * 2)),
    );
    if (picked == null || !mounted) return;
    setState(() {
      if (from) {
        _availableFrom = picked;
      } else {
        _availableTo = picked;
      }
      _errors.remove('availability');
    });
  }

  Future<void> _addPhotos() async {
    final remaining = _maxPhotos - _photos.length - _existingPhotos.length;
    if (remaining <= 0) return;
    List<XFile> picked = const [];
    try {
      picked = await ImagePicker().pickMultiImage(
        maxWidth: 1600,
        imageQuality: 85,
      );
    } catch (_) {
      picked = const [];
    }
    if (picked.isEmpty || !mounted) return;
    setState(() {
      _photos.addAll(picked.take(remaining));
      _errors.remove('photos');
    });
  }

  /// Shows the admin-configured services listing fee before the vendor
  /// commits, and blocks early when the wallet clearly can't cover it.
  /// Returns false when the vendor cancels or can't pay. The server remains
  /// the authoritative enforcer — when the preview can't load we proceed and
  /// let the backend decide (its INSUFFICIENT_BALANCE error is handled in
  /// [_submit]).
  Future<bool> _confirmListingFee() async {
    ListingFeePreview preview;
    try {
      preview = await ref.read(serviceListingFeePreviewProvider.future);
    } catch (_) {
      return true; // Preview unavailable — server enforces either way.
    }
    if (preview.feePoints <= 0) return true; // Fee disabled by admin.
    if (!mounted) return false;

    final feeMinor = preview.feePoints * preview.minorPerPoint;
    final feeRs = feeMinor / 100;
    final balanceRs = preview.balanceMinor / 100;
    final action = _isEdit ? 'save these changes' : 'publish this listing';

    if (preview.balanceMinor < feeMinor) {
      await _showInsufficientBalanceSheet(
        feePoints: preview.feePoints,
        feeRs: feeRs,
        balancePoints: preview.balancePoints,
        balanceRs: balanceRs,
      );
      return false;
    }

    final confirmed = await showOraBottomSheet<bool>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            title: 'Listing fee',
            description: 'A fee of ${preview.feePoints} points '
                '(Rs ${feeRs.toStringAsFixed(0)}) will be deducted from your '
                'wallet to $action.\n\n'
                'Your balance: ${preview.balancePoints} points '
                '(Rs ${balanceRs.toStringAsFixed(0)}) — '
                '${preview.balancePoints - preview.feePoints} points left '
                'after this.',
          ),
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: 'Confirm and pay ${preview.feePoints} points',
            onPressed: () => Navigator.of(context).pop(true),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraButton(
            label: 'Cancel',
            variant: OraButtonVariant.secondary,
            onPressed: () => Navigator.of(context).pop(false),
          ),
        ],
      ),
    );
    return confirmed == true;
  }

  Future<void> _showInsufficientBalanceSheet({
    required int feePoints,
    required double feeRs,
    required int balancePoints,
    required double balanceRs,
  }) async {
    if (!mounted) return;
    await showOraBottomSheet<void>(
      context: context,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OraSectionHeader(
            title: 'Not enough balance',
            description: "Sorry! You don't have enough balance in your "
                'wallet to publish this listing. Please add points to your '
                'wallet and try again.\n\n'
                'Required fee: $feePoints points (Rs ${feeRs.toStringAsFixed(0)})\n'
                'Your balance: $balancePoints points (Rs ${balanceRs.toStringAsFixed(0)})',
          ),
          const SizedBox(height: OraSpacing.lg),
          OraButton(
            label: 'Add points to wallet',
            onPressed: () {
              Navigator.of(context).pop();
              context.push(AppRoutes.vendorWalletAddPoints);
            },
          ),
          const SizedBox(height: OraSpacing.sm),
          OraButton(
            label: 'Not now',
            variant: OraButtonVariant.secondary,
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  Future<void> _submit() async {
    if (_submitting) return;
    if (!_validate()) {
      _revealValidationErrors();
      return;
    }
    if (!await _confirmListingFee()) return;
    final subcategory = _subcategory!;
    setState(() => _submitting = true);
    try {
      final encoded = await encodeListingPhotos(
        _photos,
        onProgress: (done, total) {
          if (mounted) {
            setState(() => _progress = 'Compressing photo $done of $total…');
          }
        },
      );
      final photos = [..._existingPhotos, ...encoded];
      assertPhotoBudget(photos);
      final coverThumb = photos.isEmpty
          ? null
          : await encodeCoverThumbFromDataUrl(photos.first);
      if (mounted) setState(() => _progress = 'Publishing…');
      // Services-module contract: the backend derives categoryId from the
      // subcategory, prices are minor units (paisa), units canonical.
      final body = <String, dynamic>{
        'subcategoryId': subcategory.id,
        'title': _titleController.text.trim(),
        'description': _descriptionController.text.trim(),
        'city': _locationController.text.trim(),
        if (_pickedLat != null && _pickedLng != null) ...{
          'lat': _pickedLat,
          'lng': _pickedLng,
        },
        'priceMinor':
            int.parse(_priceController.text.replaceAll(',', '')) * 100,
        'priceUnit': _priceUnits[_priceUnit] ?? 'job',
        'contactNumber':
            ref.read(sessionUserProfileProvider)?.phoneNumber ?? '',
        if (_features.isNotEmpty) 'features': _features.toList(),
        if (_timingController.text.trim().isNotEmpty)
          'timing': _timingController.text.trim(),
        if (_availableFrom != null && _availableTo != null) ...{
          'availableFrom': _fmtDate(_availableFrom!),
          'availableTo': _fmtDate(_availableTo!),
        },
        'images': photos,
        if (photos.isNotEmpty) 'coverThumb': coverThumb,
      };
      final mutations = ref.read(serviceMutationsProvider);
      final existing = widget.existing;
      if (existing != null) {
        await mutations.updateListing(existing, body);
      } else {
        final created = await mutations.createListing(body);
        // Services listing lifecycle is two-step: creation only stores a
        // draft, and drafts are invisible to customers. The publish call is
        // what makes it live (and charges the configured listing fee).
        await mutations.submit(created.listingId);
      }
      if (!mounted) return;
      // Published — the draft has served its purpose. The flag also stops
      // dispose() from re-saving the just-submitted content.
      _draftCleared = true;
      unawaited(FormDraftStore.clear(_draftKey));
      await showOraBottomSheet<void>(
        context: context,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OraSectionHeader(
              title: _isEdit ? 'Edit sent for review' : 'Service posted — now live',
              description: _isEdit
                  ? 'Your edited version is awaiting admin review. Customers '
                        'keep seeing the previously approved version until '
                        'the edit is approved.'
                  : 'Your service is live under the category you chose. '
                        'Customers can find it on the Services page.',
            ),
            const SizedBox(height: OraSpacing.lg),
            OraButton(
              label: 'View my services',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      );
      if (!mounted) return;
      context.go(AppRoutes.vendorHome);
    } catch (error) {
      if (!mounted) return;
      final failure = ref.read(failureMapperProvider).fromException(error);
      // Server-side authoritative rejection: balance changed or the fee
      // changed since the preview. Never show success — refresh the wallet
      // state and route the vendor to top up.
      final insufficient = switch (failure) {
        NetworkFailure(:final code) => code == 'INSUFFICIENT_BALANCE',
        ConflictFailure(:final code) => code == 'INSUFFICIENT_BALANCE',
        _ => false,
      };
      if (insufficient) {
        ref.invalidate(partnerWalletProvider);
        ref.invalidate(serviceListingFeePreviewProvider);
        ListingFeePreview? preview;
        try {
          preview = await ref.read(serviceListingFeePreviewProvider.future);
        } catch (_) {
          preview = null;
        }
        if (!mounted) return;
        await _showInsufficientBalanceSheet(
          feePoints: preview?.feePoints ?? 0,
          feeRs: (preview?.feePoints ?? 0) *
              (preview?.minorPerPoint ?? 100) /
              100,
          balancePoints: preview?.balancePoints ?? 0,
          balanceRs: (preview?.balanceMinor ?? 0) / 100,
        );
        return;
      }
      setState(() {
        _errors['submit'] = failure.userMessage;
      });
    } finally {
      if (mounted) {
        setState(() {
          _submitting = false;
          _progress = null;
        });
      }
    }
  }

  String _fmtDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  Widget _errorText(String field) {
    final error = _errors[field];
    if (error == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: OraSpacing.xxs),
      child: Text(error, style: OraTypography.caption(OraColors.danger)),
    );
  }

  @override
  Widget build(BuildContext context) {
    const padding = OraSpacing.md;
    // The draft restores category ids only — objects resolve whenever the
    // catalogue finishes loading.
    ref.listen(catalogueProvider, (_, next) {
      // Resolution mutates selection state — outside build it must go
      // through setState or the restored category never paints.
      if (next.hasValue && _pendingDraftSubcategoryId != null) {
        setState(() => _resolveDraftCategory(next.value));
      }
    });
    _resolveDraftCategory(ref.read(catalogueProvider).value);
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      body: Column(
        children: [
          const VendorHeroTop(),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(padding, 0, padding, 40),
              children: [
                const SizedBox(height: OraSpacing.sm),
                Container(
                  padding: const EdgeInsets.all(OraSpacing.md),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF9F3),
                    borderRadius: BorderRadius.circular(22),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const VendorFieldLabel(
                        icon: Icons.build_rounded,
                        label: 'Service Title',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      VendorTextField(
                        key: _fieldKeys['title'],
                        controller: _titleController,
                        hint: 'e.g. AC Installation & Repair Service',
                        textCapitalization: TextCapitalization.sentences,
                        error: _errors['title'] != null,
                        onChanged: (_) => _clearError('title'),
                      ),
                      _errorText('title'),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.notes_rounded,
                        label: 'Detailed Description',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      VendorTextField(
                        key: _fieldKeys['description'],
                        controller: _descriptionController,
                        hint:
                            'Describe your service in detail...\n(e.g. '
                            "what's included, service process, experience, "
                            'service area, etc.)',
                        textCapitalization: TextCapitalization.sentences,
                        maxLines: 4,
                        maxLength: 500,
                        error: _errors['description'] != null,
                        onChanged: (_) => _clearError('description'),
                      ),
                      Align(
                        alignment: Alignment.centerRight,
                        child: Text(
                          '${_descriptionController.text.length}/500',
                          style: OraTypography.caption(OraColors.textMuted),
                        ),
                      ),
                      _errorText('description'),
                      const SizedBox(height: OraSpacing.sm),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const VendorFieldLabel(
                                  icon: Icons.layers_rounded,
                                  label: 'Service Category',
                                ),
                                const SizedBox(height: OraSpacing.xs),
                                VendorPickerTile(
                                  key: _fieldKeys['category'],
                                  placeholder: 'Select',
                                  value: _category?.name,
                                  error: _errors['category'] != null,
                                  onTap: _pickCategory,
                                ),
                                _errorText('category'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.sm),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const VendorFieldLabel(
                                  icon: Icons.sell_rounded,
                                  label: 'Subcategory',
                                ),
                                const SizedBox(height: OraSpacing.xs),
                                VendorPickerTile(
                                  key: _fieldKeys['subcategory'],
                                  placeholder: 'Select',
                                  value: _subcategory?.name,
                                  error: _errors['subcategory'] != null,
                                  onTap: _pickSubcategory,
                                ),
                                _errorText('subcategory'),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.location_on_rounded,
                        label: 'Service Location / Coverage',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      VendorTextField(
                        key: _fieldKeys['location'],
                        controller: _locationController,
                        hint: 'Enter area, city or select on map',
                        textCapitalization: TextCapitalization.sentences,
                        suffixIcon: IconButton(
                          icon: const Icon(
                            Icons.my_location_rounded,
                            size: 18,
                            color: OraColors.gold,
                          ),
                          tooltip: 'Pick on map',
                          onPressed: _pickLocationOnMap,
                        ),
                        error: _errors['location'] != null,
                        onChanged: (_) => _clearError('location'),
                      ),
                      _errorText('location'),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.payments_rounded,
                        label: 'Service Price',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 5,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                VendorTextField(
                                  key: _fieldKeys['price'],
                                  controller: _priceController,
                                  hint: 'Enter price',
                                  prefixText: 'Rs. ',
                                  keyboardType: TextInputType.number,
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly,
                                  ],
                                  error: _errors['price'] != null,
                                  onChanged: (_) => _clearError('price'),
                                ),
                                _errorText('price'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.xs),
                          Expanded(
                            flex: 4,
                            child: VendorPickerTile(
                              placeholder: 'Per Service',
                              value: _priceUnit,
                              onTap: _pickUnit,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.calendar_month_rounded,
                        label: 'Availability',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                VendorPickerTile(
                                  key: _fieldKeys['availability'],
                                  placeholder: 'From',
                                  value: _formatDate(_availableFrom),
                                  error: _errors['availability'] != null,
                                  onTap: () => _pickDate(from: true),
                                ),
                                _errorText('availability'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.xs),
                          Expanded(
                            child: VendorPickerTile(
                              placeholder: 'To',
                              value: _formatDate(_availableTo),
                              error: _errors['availability'] != null,
                              onTap: () => _pickDate(from: false),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.schedule_rounded,
                        label: 'Service Timing',
                        required: false,
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      VendorTextField(
                        controller: _timingController,
                        hint: 'e.g. 9:00 AM – 6:00 PM',
                      ),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.check_box_rounded,
                        label: 'Service Features',
                        required: false,
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: 2,
                        mainAxisSpacing: OraSpacing.xs,
                        crossAxisSpacing: OraSpacing.xs,
                        childAspectRatio: 4.4,
                        children: [
                          for (final feature in _featureOptions)
                            VendorFeatureChip(
                              icon: feature.icon,
                              label: feature.label,
                              selected: _features.contains(feature.label),
                              onChanged: (selected) => setState(() {
                                if (selected) {
                                  _features.add(feature.label);
                                } else {
                                  _features.remove(feature.label);
                                }
                              }),
                            ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      VendorFieldLabel(
                        icon: Icons.image_rounded,
                        label: 'Add Service Photos',
                        trailing: Text(
                          '${_photos.length + _existingPhotos.length}/$_maxPhotos Photos',
                          style: OraTypography.caption(OraColors.textMuted),
                        ),
                      ),
                      const SizedBox(height: OraSpacing.xxs),
                      Text(
                        'Upload clear and high-quality images (min 1, max $_maxPhotos)',
                        style: OraTypography.caption(OraColors.textMuted),
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      SizedBox(
                        key: _fieldKeys['photos'],
                        height: 92,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            _UploadPhotoTile(onTap: _addPhotos),
                            const SizedBox(width: OraSpacing.xs),
                            for (
                              var i = 0;
                              i < _existingPhotos.length;
                              i++
                            ) ...[
                              VendorRemotePhotoThumb(
                                image: MarketplaceListing.photoProvider(
                                  _existingPhotos[i],
                                  cacheWidth: 300,
                                ),
                                onRemove: () =>
                                    setState(() => _existingPhotos.removeAt(i)),
                              ),
                              const SizedBox(width: OraSpacing.xs),
                            ],
                            for (var i = 0; i < _photos.length; i++) ...[
                              _PhotoThumb(
                                file: File(_photos[i].path),
                                onRemove: () =>
                                    setState(() => _photos.removeAt(i)),
                              ),
                              const SizedBox(width: OraSpacing.xs),
                            ],
                            if ((_photos.length + _existingPhotos.length) <
                                _maxPhotos)
                              _AddPhotoTile(onTap: _addPhotos),
                          ],
                        ),
                      ),
                      _errorText('photos'),
                      _errorText('submit'),
                      const SizedBox(height: OraSpacing.lg),
                      if (_submitting && _progress != null)
                        Padding(
                          padding: const EdgeInsets.only(bottom: OraSpacing.xs),
                          child: Text(
                            _progress!,
                            textAlign: TextAlign.center,
                            style: OraTypography.caption(OraColors.textMuted),
                          ),
                        ),
                      OraButton(
                        label: _isEdit ? 'Save changes' : 'Post Service',
                        trailingIcon: Icons.arrow_forward_rounded,
                        isLoading: _submitting,
                        onPressed: _submitting ? null : _submit,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

String? _formatDate(DateTime? date) {
  if (date == null) return null;
  const months = [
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
  return '${date.day} ${months[date.month - 1]} ${date.year}';
}

/// Dashed "Upload Photos" tile — first slot in the photo row.
class _UploadPhotoTile extends StatelessWidget {
  const _UploadPhotoTile({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return OraTapScale(
      child: GestureDetector(
        onTap: onTap,
        child: const CustomPaint(
          painter: _DashedBorderPainter(
            color: OraColors.gold,
            radius: OraRadius.input,
          ),
          child: SizedBox(
            width: 92,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.cloud_upload_outlined,
                  size: 26,
                  color: OraColors.gold,
                ),
                SizedBox(height: OraSpacing.xxs),
                Text(
                  'Upload\nPhotos',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: OraColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Small "+" tile shown after the last photo when more can be added.
class _AddPhotoTile extends StatelessWidget {
  const _AddPhotoTile({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return OraTapScale(
      child: GestureDetector(
        onTap: onTap,
        child: const CustomPaint(
          painter: _DashedBorderPainter(
            color: OraColors.primaryMuted,
            radius: OraRadius.input,
          ),
          child: SizedBox(
            width: 92,
            child: Icon(
              Icons.add_photo_alternate_outlined,
              size: 24,
              color: OraColors.textMuted,
            ),
          ),
        ),
      ),
    );
  }
}

class _PhotoThumb extends StatelessWidget {
  const _PhotoThumb({required this.file, required this.onRemove});

  final File file;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 92,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(OraRadius.input),
              child: Image.file(file, fit: BoxFit.cover),
            ),
          ),
          Positioned(
            top: -4,
            right: -4,
            child: GestureDetector(
              onTap: onRemove,
              child: Container(
                width: 22,
                height: 22,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: OraColors.textPrimary,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.close_rounded,
                  size: 13,
                  color: OraColors.onPhoto,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Rounded dashed-stroke painter for the upload tiles.
class _DashedBorderPainter extends CustomPainter {
  const _DashedBorderPainter({required this.color, required this.radius});

  final Color color;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    final rect = Offset.zero & size;
    final rrect = RRect.fromRectAndRadius(
      rect.deflate(0.7),
      Radius.circular(radius),
    );
    final path = Path()..addRRect(rrect);
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        final end = (distance + 5).clamp(0, metric.length);
        canvas.drawPath(metric.extractPath(distance, end.toDouble()), paint);
        distance += 9;
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorderPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.radius != radius;
}
