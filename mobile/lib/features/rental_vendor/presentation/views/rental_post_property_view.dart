import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_motion.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../../app/di/providers.dart';
import '../../../../core/storage/form_draft_store.dart';
import '../../../marketplace/catalogue/catalogue_models.dart';
import '../../../marketplace/catalogue/catalogue_provider.dart';
import '../../../marketplace/shared/widgets/ora_map_location_picker.dart';
import '../../../marketplace/data/listing_photo_codec.dart';
import '../../../marketplace/data/marketplace_models.dart';
import '../../../marketplace/data/marketplace_providers.dart';
import '../../../registration/widgets/registration_scaffold.dart'
    show RegOption, showRegOptions;
import '../../../vendor/presentation/widgets/vendor_ui_kit.dart';
import '../../../wallet/partner_wallet.dart';
import '../../../../core/errors/app_failure.dart';

// Backend priceUnit enum: night | day | month.
const _priceUnits = ['Per Night', 'Per Day', 'Per Month'];

const _amenityOptions = [
  (label: 'Wi-Fi', icon: Icons.wifi_rounded),
  (label: 'AC', icon: Icons.ac_unit_rounded),
  (label: 'Parking', icon: Icons.local_parking_rounded),
  (label: 'Furnished', icon: Icons.chair_rounded),
  (label: 'Kitchen', icon: Icons.soup_kitchen_rounded),
  (label: 'TV', icon: Icons.tv_rounded),
  (label: 'Security', icon: Icons.verified_user_rounded),
  (label: 'Laundry', icon: Icons.local_laundry_service_rounded),
];

const _maxPhotos = 6;
// Photo-less V1: the moderated listing API doesn't persist images yet, so
// at least one photo is mandatory on submit.
const _minPhotos = 1;

/// "Post a Rental Property" — the rental-vendor publishing form. Posts to
/// /v1/vendor/listings; opened with [existing] it edits via PATCH instead.
class RentalPostPropertyView extends ConsumerStatefulWidget {
  const RentalPostPropertyView({super.key, this.existing});

  final MarketplaceListing? existing;

  @override
  ConsumerState<RentalPostPropertyView> createState() =>
      _RentalPostPropertyViewState();
}

class _RentalPostPropertyViewState
    extends ConsumerState<RentalPostPropertyView> {
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _priceController = TextEditingController();
  final _locationController = TextEditingController();
  double? _pickedLat;
  double? _pickedLng;
  final _contactController = TextEditingController();
  final _emailController = TextEditingController();
  final Map<String, String> _errors = {};

  RentalCategory? _category;
  RentalSubcategory? _subcategory;
  String _priceUnit = 'Per Month';
  DateTime? _availableFrom;
  DateTime? _availableTo;
  final Set<String> _amenities = {};
  final List<XFile> _photos = [];
  final List<String> _existingPhotos = [];
  bool _submitting = false;
  String? _progress;

  // Keys anchor each validatable field so a failed submit can scroll the
  // first invalid one into view — errors render inline far up/down a long
  // form and are otherwise invisible from the submit button.
  final Map<String, GlobalKey> _fieldKeys = {
    for (final f in _validationOrder) f: GlobalKey(),
  };

  /// Visual order of validatable fields — the "first" error follows what
  /// the vendor sees top-to-bottom, not validation-check order.
  static const _validationOrder = [
    'title',
    'description',
    'propertyType',
    'price',
    'location',
    'availability',
    'photos',
    'contact',
  ];

  static const _fieldLabels = {
    'title': 'property title',
    'description': 'description',
    'propertyType': 'property type',
    'price': 'rent price',
    'location': 'location',
    'availability': 'availability dates',
    'photos': 'at least one photo',
    'contact': 'contact number',
  };

  bool get _isEdit => widget.existing != null;

  // ── Draft autosave (new posts only) ────────────────────────────────
  // Same protection as the service form: backing out or getting killed
  // mid-listing no longer wipes the work. Cleared on successful submit.
  static const _draftKey = 'rental_post';
  Timer? _draftSaveTimer;
  Timer? _debounceSave;
  bool _draftCleared = false;
  bool _draftRestored = false;
  String? _pendingDraftCategoryId;
  String? _pendingDraftSubcategoryId;
  bool _draftRestoreNotified = false;

  /// Registration property-type string → catalogue subcategory id. The
  /// host already answered this at registration; preselecting it means
  /// the per-listing picker only needs attention when a listing differs
  /// from the registered property kind.
  static const _registrationTypeToSubcategory = {
    'Hotel': 'hotel_stays',
    'House': 'houses',
    'Apartment / Flat': 'apartments_flats',
    'Guest House': 'guest_houses',
    'Farmhouse': 'farmhouses',
    'Room / Shared Room': 'rooms_shared_rooms',
    'Resort': 'resorts',
    'Shop / Commercial': 'shops_retail_spaces',
  };

  @override
  void initState() {
    super.initState();
    for (final c in [
      _titleController,
      _descriptionController,
      _priceController,
      _locationController,
      _contactController,
      _emailController,
    ]) {
      c.addListener(_scheduleDraftSave);
    }
    if (!_isEdit) {
      _restoreDraft();
      // Structural edits (photos, amenities, dates, type) don't fire
      // controller listeners — periodic net catches them even on app kill.
      _draftSaveTimer = Timer.periodic(
        const Duration(seconds: 3),
        (_) => _saveDraft(),
      );
    }
    if (widget.existing == null) _prefillPropertyTypeFromRegistration();
    final existing = widget.existing;
    if (existing == null) return;
    _titleController.text = existing.title;
    _descriptionController.text = existing.description;
    _priceController.text = existing.price.toString();
    _locationController.text = existing.location;
    _contactController.text = existing.contactNumber;
    _emailController.text = existing.email ?? '';
    _priceUnit = _priceUnits.contains(existing.priceUnit)
        ? existing.priceUnit
        : 'Per Month';
    _amenities.addAll(existing.amenities);
    _existingPhotos.addAll(existing.photos);
    _availableFrom = DateTime.tryParse(existing.availableFrom ?? '');
    _availableTo = DateTime.tryParse(existing.availableTo ?? '');
    final catalogue = ref.read(catalogueProvider).value;
    _category = catalogue?.rentalCategory(existing.categoryId);
    if (_category != null) {
      for (final sub in _category!.subcategories) {
        if (sub.id == existing.subcategoryId) _subcategory = sub;
      }
    }
  }

  void _scheduleDraftSave() {
    if (_isEdit || _draftCleared) return;
    _debounceSave?.cancel();
    _debounceSave = Timer(const Duration(milliseconds: 500), _saveDraft);
  }

  Map<String, dynamic> _draftSnapshot() => {
        'title': _titleController.text,
        'description': _descriptionController.text,
        'price': _priceController.text,
        'location': _locationController.text,
        'contact': _contactController.text,
        'email': _emailController.text,
        'priceUnit': _priceUnit,
        'categoryId': _category?.id ?? _pendingDraftCategoryId,
        'subcategoryId': _subcategory?.id ?? _pendingDraftSubcategoryId,
        'amenities': _amenities.toList(),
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
    _draftRestored = true;
    setState(() {
      _titleController.text = draft['title'] as String? ?? '';
      _descriptionController.text = draft['description'] as String? ?? '';
      _priceController.text = draft['price'] as String? ?? '';
      _locationController.text = draft['location'] as String? ?? '';
      _contactController.text = draft['contact'] as String? ?? '';
      _emailController.text = draft['email'] as String? ?? '';
      if (draft['priceUnit'] is String &&
          _priceUnits.contains(draft['priceUnit'])) {
        _priceUnit = draft['priceUnit'] as String;
      }
      _pendingDraftCategoryId = draft['categoryId'] as String?;
      _pendingDraftSubcategoryId = draft['subcategoryId'] as String?;
      if (draft['amenities'] is List) {
        _amenities.addAll((draft['amenities'] as List).whereType<String>());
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
    final cat = catalogue.rentalCategory(_pendingDraftCategoryId ?? '');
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

  Future<void> _prefillPropertyTypeFromRegistration() async {
    // A restored draft carries the host's latest deliberate choice — the
    // registration-derived default must never overwrite it.
    if (_draftRestored) return;
    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.get<Map<String, dynamic>>(
        '/vendors/rental/application-status',
        context: apiClient.newContext(),
      );
      final data = (response.data?['data'] as Map<String, dynamic>?) ??
          const <String, dynamic>{};
      final app = (data['application'] as Map<String, dynamic>?) ??
          const <String, dynamic>{};
      final registered = app['propertyType'];
      if (registered is! String || registered.isEmpty || !mounted) return;
      final subId = _registrationTypeToSubcategory[registered];
      if (subId == null) return;
      final catalogue = ref.read(catalogueProvider).value;
      if (catalogue == null) return;
      for (final c in catalogue.rental) {
        for (final sub in c.subcategories) {
          if (sub.id == subId) {
            setState(() {
              _category = c;
              _subcategory = sub;
            });
            return;
          }
        }
      }
    } catch (_) {
      // Prefill is a convenience — a failure leaves the empty picker,
      // which the validation already covers honestly.
    }
  }

  @override
  void dispose() {
    _draftSaveTimer?.cancel();
    _debounceSave?.cancel();
    if (!_isEdit && !_draftCleared) _saveDraft();
    _titleController.dispose();
    _descriptionController.dispose();
    _priceController.dispose();
    _locationController.dispose();
    _contactController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  void _clearError(String field) => setState(() => _errors.remove(field));

  bool _validate() {
    _errors.clear();
    if (_titleController.text.trim().length < 3) {
      _errors['title'] = 'Enter a property title.';
    }
    if (_descriptionController.text.trim().length < 10) {
      _errors['description'] = 'Describe your property (min 10 characters).';
    }
    if (_subcategory == null) {
      _errors['propertyType'] = 'Select a property type.';
    }
    final price = int.tryParse(_priceController.text.replaceAll(',', ''));
    if (price == null || price <= 0) {
      _errors['price'] = 'Enter a valid rent.';
    }
    if (_locationController.text.trim().length < 3) {
      _errors['location'] = 'Enter the property location.';
    }
    if (_photos.length + _existingPhotos.length < _minPhotos) {
      _errors['photos'] = 'Add at least one photo of the property.';
    }
    final contact = _contactController.text.trim().replaceAll(
      RegExp(r'[\s-]'),
      '',
    );
    final digitsOnly = contact.startsWith('+92')
        ? '0${contact.substring(3)}'
        : contact;
    if (!RegExp(r'^03\d{9}$').hasMatch(digitsOnly)) {
      _errors['contact'] =
          'Enter an 11-digit mobile number (03XXXXXXXXX).';
    }
    if (_availableFrom == null || _availableTo == null) {
      _errors['availability'] = 'Select the availability start and end dates.';
    } else if (!_availableFrom!.isBefore(_availableTo!)) {
      _errors['availability'] =
          'The availability start date must be before the end date.';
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
      // Reverse-geocoded label prefilles the text field — the vendor can
      // still edit it freely; coordinates stay authoritative underneath.
      if (picked.label.isNotEmpty) {
        _locationController.text = picked.label;
      }
      _errors.remove('location');
    });
  }

  Future<void> _pickPropertyType() async {
    final catalogue = ref.read(catalogueProvider).value;
    if (catalogue == null || catalogue.rental.isEmpty) return;
    final options = <String, (RentalCategory, RentalSubcategory)>{};
    for (final c in catalogue.rental) {
      for (final s in c.subcategories) {
        options['${s.name} · ${c.name}'] = (c, s);
      }
    }
    final picked = await showRegOptions(
      context,
      title: 'Property type',
      options: [for (final label in options.keys) RegOption(label)],
      selected: _subcategory == null || _category == null
          ? null
          : '${_subcategory!.name} · ${_category!.name}',
    );
    if (picked == null || !mounted) return;
    final entry = options[picked];
    if (entry == null) return;
    setState(() {
      _category = entry.$1;
      _subcategory = entry.$2;
      _errors.remove('propertyType');
    });
  }

  Future<void> _pickUnit() async {
    final picked = await showRegOptions(
      context,
      title: 'Rent unit',
      options: [for (final u in _priceUnits) RegOption(u)],
      selected: _priceUnit,
    );
    if (picked == null || !mounted) return;
    setState(() => _priceUnit = picked);
  }

  String _fmtDate(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/'
      '${d.month.toString().padLeft(2, '0')}/${d.year}';

  Future<void> _pickDate({required bool isFrom}) async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: isFrom
          ? (_availableFrom ?? now)
          : (_availableTo ?? _availableFrom ?? now),
      firstDate: now,
      lastDate: now.add(const Duration(days: 730)),
    );
    if (picked == null || !mounted) return;
    setState(() {
      if (isFrom) {
        _availableFrom = picked;
      } else {
        _availableTo = picked;
      }
      if (_availableFrom != null &&
          _availableTo != null &&
          _availableFrom!.isBefore(_availableTo!)) {
        _errors.remove('availability');
      }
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

  /// Shows the admin-configured listing fee before the vendor commits, and
  /// blocks early when the wallet clearly can't cover it. Returns false when
  /// the vendor cancels or can't pay. The server remains the authoritative
  /// enforcer — when the preview can't load we proceed and let the backend
  /// decide (its INSUFFICIENT_BALANCE error is handled in [_submit]).
  Future<bool> _confirmListingFee() async {
    ListingFeePreview preview;
    try {
      preview = await ref.read(rentalListingFeePreviewProvider.future);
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
                '(Rs ${balanceRs.toStringAsFixed(0)}).',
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
              context.push(AppRoutes.rentalVendorWalletAddPoints);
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

  /// Validation feedback: inline errors render at the field — often far
  /// off-screen in this long form — so a bare failed submit looks like a
  /// dead button. Scroll the first invalid field into view, close the
  /// keyboard so nothing covers it, and name every problem in a SnackBar.
  void _revealValidationErrors() {
    FocusScope.of(context).unfocus();
    final invalid = [
      for (final f in _validationOrder)
        if (_errors.containsKey(f)) f,
    ];
    if (invalid.isEmpty) return;
    ScaffoldMessenger.of(context).showSnackBar(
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
      // Cover thumbnail for browse cards — generated from whatever photo
      // ends up first (an existing server photo in edit flow or a new pick).
      String? coverThumb;
      if (photos.isNotEmpty) {
        if (mounted) setState(() => _progress = 'Preparing cover photo…');
        coverThumb = await encodeCoverThumbFromDataUrl(photos.first);
      }
      if (mounted) setState(() => _progress = 'Publishing…');
      final details = <String, dynamic>{
        'subcategoryName': subcategory.name,
        if (_availableFrom != null) 'availableFrom': _isoDate(_availableFrom!),
        if (_availableTo != null) 'availableTo': _isoDate(_availableTo!),
        if (_amenities.isNotEmpty) 'amenities': _amenities.toList(),
        if (_emailController.text.trim().isNotEmpty)
          'email': _emailController.text.trim(),
      };
      final body = <String, dynamic>{
        'type': 'rental',
        'categoryId': _category!.id,
        'subcategoryId': subcategory.id,
        'title': _titleController.text.trim(),
        'description': _descriptionController.text.trim(),
        'price': int.parse(_priceController.text.replaceAll(',', '')),
        'priceUnit': _priceUnit,
        'location': _locationController.text.trim(),
        if (_pickedLat != null && _pickedLng != null) ...{
          'lat': _pickedLat,
          'lng': _pickedLng,
        },
        'contactNumber': _contactController.text
            .trim()
            .replaceAll(RegExp(r'[\s-]'), ''),
        'details': details,
        'photos': photos,
        if (coverThumb != null) 'coverThumb': coverThumb,
      };
      final mutations = ref.read(listingMutationsProvider);
      final existing = widget.existing;
      if (existing != null) {
        await mutations.update(existing, body..remove('type'));
      } else {
        // create() already chains create→submit internally (see
        // _createRentalListing) — the listing is live when this returns.
        // A legacy second 'status: published' update used to run here and
        // PATCHed an empty body, surfacing a phantom "propertyType is
        // required" error on listings that had actually gone live.
        await mutations.create(body);
      }
      // The publish/edit deducted the listing fee — refresh wallet surfaces
      // so balance and history are current when the vendor opens them.
      ref.invalidate(partnerWalletProvider);
      ref.invalidate(rentalListingFeePreviewProvider);
      if (!mounted) return;
      // Published — draft has served its purpose. The flag also stops
      // dispose() from re-saving the just-submitted content.
      _draftCleared = true;
      await FormDraftStore.clear(_draftKey);
      if (!mounted) return;
      await showOraBottomSheet<void>(
        context: context,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OraSectionHeader(
              title: _isEdit ? 'Changes published' : 'Property is live',
              description: _isEdit
                  ? 'Your changes are live on the Rental pages right now.'
                  : 'Your listing is live on the Rental pages right now. '
                      'You can edit, pause or remove it anytime from your '
                      'properties.',
            ),
            const SizedBox(height: OraSpacing.lg),
            OraButton(
              label: 'View my properties',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      );
      if (!mounted) return;
      context.go(AppRoutes.rentalVendorHome);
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
        ref.invalidate(rentalListingFeePreviewProvider);
        ListingFeePreview? preview;
        try {
          preview = await ref.read(rentalListingFeePreviewProvider.future);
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

  String _isoDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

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
          const VendorHeroTop(
            asset: 'assets/vendor/rental_top.png',
            topStrip: [Color(0xFFFE7709), Color(0xFFFE810E), Color(0xFFFEE0D0)],
          ),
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
                        icon: Icons.home_rounded,
                        label: 'Property / Rental Title',
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      VendorTextField(
                        key: _fieldKeys['title'],
                        controller: _titleController,
                        hint: 'e.g. 2-Bed Apartment in Gulberg, Lahore',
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
                            'Write a detailed description about your '
                            'property...\n(e.g. size, features, nearby '
                            'places, rules, etc.)',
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
                                  label: 'Property Type',
                                ),
                                const SizedBox(height: OraSpacing.xs),
                                VendorPickerTile(
                                  key: _fieldKeys['propertyType'],
                                  placeholder: 'Select',
                                  value: _subcategory?.name,
                                  error: _errors['propertyType'] != null,
                                  onTap: _pickPropertyType,
                                ),
                                _errorText('propertyType'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.sm),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const VendorFieldLabel(
                                  icon: Icons.payments_rounded,
                                  label: 'Rental Price',
                                ),
                                const SizedBox(height: OraSpacing.xs),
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
                                const SizedBox(height: OraSpacing.xxs),
                                VendorPickerTile(
                                  placeholder: '/ Month',
                                  value: _priceUnit,
                                  onTap: _pickUnit,
                                ),
                                _errorText('price'),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const VendorFieldLabel(
                                  icon: Icons.location_on_rounded,
                                  label: 'Location',
                                ),
                                const SizedBox(height: OraSpacing.xs),
                                VendorTextField(
                                  key: _fieldKeys['location'],
                                  controller: _locationController,
                                  hint: 'Enter address',
                                  suffixIcon: IconButton(
                                    icon: const Icon(
                                      Icons.my_location_rounded,
                                      size: 18,
                                      color: OraColors.gold,
                                    ),
                                    tooltip: 'Pick on map',
                                    onPressed: _pickLocationOnMap,
                                  ),
                                  textCapitalization:
                                      TextCapitalization.sentences,
                                  error: _errors['location'] != null,
                                  onChanged: (_) => _clearError('location'),
                                ),
                                _errorText('location'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.sm),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const VendorFieldLabel(
                                  icon: Icons.calendar_month_rounded,
                                  label: 'Availability',
                                ),
                                const SizedBox(height: OraSpacing.xs),
                                VendorPickerTile(
                                  key: _fieldKeys['availability'],
                                  placeholder: 'From',
                                  value: _availableFrom == null
                                      ? null
                                      : _fmtDate(_availableFrom!),
                                  error: _errors['availability'] != null,
                                  onTap: () => _pickDate(isFrom: true),
                                ),
                                const SizedBox(height: OraSpacing.xxs),
                                VendorPickerTile(
                                  placeholder: 'To',
                                  value: _availableTo == null
                                      ? null
                                      : _fmtDate(_availableTo!),
                                  error: _errors['availability'] != null,
                                  onTap: () => _pickDate(isFrom: false),
                                ),
                                _errorText('availability'),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: OraSpacing.md),
                      const VendorFieldLabel(
                        icon: Icons.star_rounded,
                        label: 'Amenities (Select all that apply)',
                        required: false,
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      LayoutBuilder(
                        builder: (context, constraints) {
                          final chipW =
                              (constraints.maxWidth - OraSpacing.xs) / 2;
                          return Wrap(
                            spacing: OraSpacing.xs,
                            runSpacing: OraSpacing.xs,
                            children: [
                              for (final option in _amenityOptions)
                                SizedBox(
                                  width: chipW,
                                  child: VendorFeatureChip(
                                    icon: option.icon,
                                    label: option.label,
                                    selected: _amenities.contains(option.label),
                                    onChanged: (selected) => setState(() {
                                      if (selected) {
                                        _amenities.add(option.label);
                                      } else {
                                        _amenities.remove(option.label);
                                      }
                                    }),
                                  ),
                                ),
                            ],
                          );
                        },
                      ),
                      const SizedBox(height: OraSpacing.md),
                      VendorFieldLabel(
                        icon: Icons.photo_camera_rounded,
                        label: 'Add Property Photos',
                        trailing: Text(
                          '${_photos.length + _existingPhotos.length}/$_maxPhotos Photos',
                          style: OraTypography.caption(OraColors.textMuted),
                        ),
                      ),
                      const SizedBox(height: OraSpacing.xxs),
                      Text(
                        'Upload clear and high-quality images '
                        '(min 1, max $_maxPhotos)',
                        style: OraTypography.caption(OraColors.textMuted),
                      ),
                      const SizedBox(height: OraSpacing.xs),
                      SizedBox(
                        key: _fieldKeys['photos'],
                        height: 92,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            VendorUploadTile(onTap: _addPhotos),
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
                              VendorPhotoThumb(
                                file: File(_photos[i].path),
                                onRemove: () =>
                                    setState(() => _photos.removeAt(i)),
                              ),
                              const SizedBox(width: OraSpacing.xs),
                            ],
                            if ((_photos.length + _existingPhotos.length) <
                                _maxPhotos)
                              VendorAddPhotoTile(onTap: _addPhotos),
                          ],
                        ),
                      ),
                      _errorText('photos'),
                      _errorText('submit'),
                      const SizedBox(height: OraSpacing.lg),
                      const VendorFieldLabel(
                        icon: Icons.person_rounded,
                        label: 'Contact Details',
                      ),
                      const SizedBox(height: OraSpacing.sm),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                VendorTextField(
                                  key: _fieldKeys['contact'],
                                  controller: _contactController,
                                  hint: '0300 1234567',
                                  keyboardType: TextInputType.phone,
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly,
                                    LengthLimitingTextInputFormatter(11),
                                  ],
                                  error: _errors['contact'] != null,
                                  onChanged: (_) => _clearError('contact'),
                                ),
                                _errorText('contact'),
                              ],
                            ),
                          ),
                          const SizedBox(width: OraSpacing.sm),
                          Expanded(
                            child: VendorTextField(
                              controller: _emailController,
                              hint: 'your@email.com',
                              keyboardType: TextInputType.emailAddress,
                            ),
                          ),
                        ],
                      ),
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
                        label: _isEdit
                            ? 'Save changes'
                            : 'Post Rental Property',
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
