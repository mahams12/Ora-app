import 'dart:io';
import '../../../app/theme/ora_radius.dart';
import '../../../app/theme/ora_elevation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../marketplace/shared/widgets/ora_map_location_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../app/di/providers.dart';
import '../../../app/router/routes.dart';
import '../../../app/theme/ora_colors.dart';
import '../../../app/theme/ora_spacing.dart';
import '../../../app/theme/ora_typography.dart';
import '../../../app/theme/widgets/widgets.dart';
import '../data/registration_documents.dart';
import '../widgets/registration_scaffold.dart';

/// Normalises an E.164 Pakistani number to the local 11-digit form the
/// contact field enforces — same rule as the service-vendor form.
String _toLocalContact(String? phone) {
  if (phone == null) return '';
  if (phone.startsWith('+92') && phone.length == 13) {
    return '0${phone.substring(3)}';
  }
  return phone;
}

const _propertyTypes = [
  'Hotel',
  'House',
  'Apartment / Flat',
  'Guest House',
  'Farmhouse',
  'Room / Shared Room',
  'Resort',
  'Shop / Commercial',
];
/// Rental host registration — host details, property info and the optional
/// documents shown in the rentals registration design. Submits server-side
/// via POST /v1/vendors/onboarding (D-02 vendors/{uid}_rental → pending).
class RentalRegistrationView extends ConsumerStatefulWidget {
  const RentalRegistrationView({super.key});

  @override
  ConsumerState<RentalRegistrationView> createState() =>
      _RentalRegistrationViewState();
}

class _RentalRegistrationViewState
    extends ConsumerState<RentalRegistrationView> {
  late final TextEditingController _fullNameController;
  late final TextEditingController _contactController;
  final _cnicController = TextEditingController();
  final _addressController = TextEditingController();
  final _locationController = TextEditingController();
  double? _pickedLat;
  double? _pickedLng;
  final _propertyNameController = TextEditingController();
  final _detailsController = TextEditingController();
  final Map<String, String> _errors = {};

  String? _propertyType;
  XFile? _hostPhoto;
  final List<XFile> _propertyPhotos = [];
  XFile? _cnicFront;
  XFile? _cnicBack;
  XFile? _ownershipDocument;
  XFile? _businessLicense;
  bool _submitting = false;
  String? _submitError;

  /// Documents already stored with a previous submission of this
  /// application (server-side) — the host may replace them but does not
  /// have to re-upload them on every resubmission round.
  final Set<String> _docsOnFile = {};

  @override
  void initState() {
    super.initState();
    // No account-derived defaults: the form starts empty for a first-time
    // application, and resubmissions are restored from the previously
    // submitted application itself — never from the account profile.
    _fullNameController = TextEditingController();
    _contactController = TextEditingController();
    _loadPriorApplication();
  }

  /// GET /vendors/rental/application-status → restore every field the host
  /// submitted before, so review rounds (info_requested / rejected) never
  /// force retyping. Silent no-op for first-time registrations.
  Future<void> _loadPriorApplication() async {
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
      if (app.isEmpty || !mounted) return;
      setState(() {
        String? str(String key) {
          final v = app[key];
          return v is String && v.isNotEmpty ? v : null;
        }

        final cnic = str('cnicNumber')?.replaceAll('-', '') ?? '';
        if (cnic.length == 13) {
          _cnicController.text =
              '${cnic.substring(0, 5)}-${cnic.substring(5, 12)}-${cnic.substring(12)}';
        }
        _fullNameController.text = str('legalName') ?? str('displayName') ?? '';
        _contactController.text = _toLocalContact(str('phone'));
        // Rental maps businessName ↔ property name and serviceAreas[0] ↔
        // the location string the host picked.
        _propertyNameController.text = str('businessName') ?? '';
        _addressController.text = str('businessAddress') ?? '';
        _detailsController.text = str('about') ?? '';
        final pt = str('propertyType');
        if (pt != null && _propertyTypes.contains(pt)) {
          _propertyType = pt;
        }
        final areas = app['serviceAreas'];
        final areaCandidate =
            areas is List && areas.isNotEmpty ? '${areas.first}' : null;
        if (areaCandidate != null) {
          _locationController.text = areaCandidate;
        }
        final docs = app['documentsOnFile'];
        if (docs is List) {
          _docsOnFile.addAll(docs.whereType<String>());
        }
      });
    } catch (_) {
      // First-time registration or offline — the empty form is the correct
      // fallback, so a failed prefill is intentionally silent.
    }
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _contactController.dispose();
    _cnicController.dispose();
    _addressController.dispose();
    _locationController.dispose();
    _propertyNameController.dispose();
    _detailsController.dispose();
    super.dispose();
  }

  void _changed(String field) => setState(() => _errors.remove(field));

  bool _validate() {
    _errors.clear();
    if (_fullNameController.text.trim().length < 2) {
      _errors['fullName'] = 'Enter your full name.';
    }
    if (!RegExp(r'^\d{10,11}$').hasMatch(_contactController.text.trim())) {
      _errors['contactNumber'] = 'Enter your 11-digit mobile number.';
    }
    if (!RegExp(r'^\d{5}-?\d{7}-?\d$').hasMatch(_cnicController.text.trim())) {
      _errors['cnicNumber'] = 'Enter CNIC as 35202-1234567-1.';
    }
    if (_addressController.text.trim().length < 4) {
      _errors['address'] = 'Enter your address.';
    }
    if (_propertyType == null) {
      _errors['propertyType'] = 'Select a property type.';
    }
    if (_propertyNameController.text.trim().length < 2) {
      _errors['propertyName'] = 'Enter the property name.';
    }
    if (_locationController.text.trim().length < 3) {
      _errors['location'] = 'Enter the property location.';
    }
    // CNIC both sides are mandatory — same bar as service vendor
    // registration. A previously-submitted document on file satisfies the
    // requirement on resubmission rounds.
    final cnicFrontMissing =
        _cnicFront == null && !_docsOnFile.contains('cnicFront');
    final cnicBackMissing =
        _cnicBack == null && !_docsOnFile.contains('cnicBack');
    if (cnicFrontMissing || cnicBackMissing) {
      _errors['cnicDocs'] = cnicFrontMissing && cnicBackMissing
          ? 'Attach photos of your CNIC front and back.'
          : cnicFrontMissing
              ? 'Attach a photo of your CNIC front.'
              : 'Attach a photo of your CNIC back.';
    }
    setState(() {});
    return _errors.isEmpty;
  }

  static const _maxPropertyPhotos = 4;

  Future<void> _addPropertyPhotos() async {
    final remaining = _maxPropertyPhotos - _propertyPhotos.length;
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
    setState(() => _propertyPhotos.addAll(picked.take(remaining)));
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

  Future<void> _pick(
    String field,
    String title,
    List<String> options,
    void Function(String) apply, {
    String? selected,
  }) async {
    final value = await showRegOptions(
      context,
      title: title,
      options: [for (final o in options) RegOption(o)],
      selected: selected,
    );
    if (value == null || !mounted) return;
    setState(() {
      apply(value);
      _errors.remove(field);
    });
  }

  Future<void> _pickPhoto(void Function(XFile) apply) async {
    final file = await pickRegDocument();
    if (file == null || !mounted) return;
    setState(() => apply(file));
  }

  Future<void> _submit() async {
    if (_submitting || !_validate()) return;
    setState(() {
      _submitting = true;
      _submitError = null;
    });
    try {
      // D-02 vendor model: vendors/{uid}_rental doc → pending until an
      // admin approves it. The dashboard gate keys off vendorRoles in /me.
      final location = _locationController.text.trim();
      final city = location.contains(',')
          ? location.substring(location.lastIndexOf(',') + 1).trim()
          : location;
      final cnicDigits = _cnicController.text.trim().replaceAll('-', '');
      // Documents are optional at registration for rental hosts by design
      // ("optional at first, mandatory later") — but when the host does
      // attach them they must actually reach the backend, not just the UI.
      final documents = <String, Object>{
        if (_cnicFront != null)
          'cnicFront': await encodeRegistrationDocument(_cnicFront!),
        if (_cnicBack != null)
          'cnicBack': await encodeRegistrationDocument(_cnicBack!),
        if (_ownershipDocument != null)
          'ownershipDocument':
              await encodeRegistrationDocument(_ownershipDocument!),
        if (_businessLicense != null)
          'businessLicense':
              await encodeRegistrationDocument(_businessLicense!),
        // Multi-photo pipeline (added with the 4-photo property tile) —
        // the array key is what the backend validates and admin renders.
        if (_propertyPhotos.isNotEmpty)
          'propertyPhotos': [
            for (final photo in _propertyPhotos)
              await encodeRegistrationDocument(photo),
          ],
        if (_hostPhoto != null)
          'hostPhoto': await encodeRegistrationDocument(_hostPhoto!),
      };
      await ref.read(submitVendorOnboardingUseCaseProvider).call(
        body: {
          'kind': 'rental',
          if (documents.isNotEmpty) 'documents': documents,
          'displayName': _fullNameController.text.trim(),
          'businessName': _propertyNameController.text.trim(),
          'city': city.isEmpty ? 'Other' : city,
          'serviceAreas': [if (location.isNotEmpty) location],
          'propertyType': _propertyType,
          'businessAddress': _addressController.text.trim(),
          if (_detailsController.text.trim().isNotEmpty)
            'about': _detailsController.text.trim(),
          'publicContactConsent': true,
          'private': {
            'legalName': _fullNameController.text.trim(),
            'cnicNumber':
                '${cnicDigits.substring(0, 5)}-${cnicDigits.substring(5, 12)}-${cnicDigits.substring(12)}',
            'phone': _contactController.text.trim(),
          },
        },
      );
      await ref
          .read(authStateNotifierProvider.notifier)
          .refreshCanonicalProfile();
      if (!mounted) return;
      setState(() => _submitting = false);
      await showOraBottomSheet<void>(
        context: context,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const OraSectionHeader(
              title: "Application received — we'll notify you after review",
              description:
                  'Your rental host registration is saved. The rental '
                  'dashboard unlocks once an admin approves it.',
            ),
            const SizedBox(height: OraSpacing.lg),
            OraButton(
              label: 'Back to Home',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      );
      if (mounted) context.go(AppRoutes.home);
    } catch (error) {
      if (!mounted) return;
      setState(
        () => _submitError = ref
            .read(failureMapperProvider)
            .fromException(error)
            .userMessage,
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _field({
    required String field,
    required IconData icon,
    required String label,
    required TextEditingController controller,
    String? hint,
    TextInputType? keyboardType,
    TextCapitalization capitalization = TextCapitalization.none,
    bool verified = false,
    int maxLines = 1,
    List<TextInputFormatter>? inputFormatters,
    Widget? trailing,
  }) {
    final errorField = switch (field) {
      'full-name' => 'fullName',
      'contact-number' => 'contactNumber',
      'cnic-number' => 'cnicNumber',
      'address' => 'address',
      'property-name' => 'propertyName',
      _ => field,
    };
    return RegFieldTile(
      fieldKey: ValueKey('rental-$field'),
      icon: icon,
      label: label,
      controller: controller,
      hint: hint,
      keyboardType: keyboardType,
      textCapitalization: capitalization,
      verified: verified,
      errorText: _errors[errorField],
      maxLines: maxLines,
      inputFormatters: inputFormatters,
      trailing: trailing,
      onChanged: (_) => _changed(errorField),
    );
  }

  @override
  Widget build(BuildContext context) {
    return OraRegistrationScaffold(
      title: 'Rentals\nRegistration',
      subtitle: 'List your property and start earning today!',
      heroAsset: 'assets/brand/reg_rental.webp',
      footer: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: OraSpacing.sm),
          const RegInfoBanner(),
          if (_submitError != null) ...[
            const SizedBox(height: OraSpacing.sm),
            Text(
              _submitError!,
              key: const ValueKey('rental-submit-error'),
              style: OraTypography.body(OraColors.danger),
            ),
          ],
          const SizedBox(height: OraSpacing.md),
          OraButton(
            label: 'Submit Registration',
            trailingIcon: Icons.arrow_forward_rounded,
            isLoading: _submitting,
            onPressed: _submitting ? null : _submit,
          ),
          const SizedBox(height: OraSpacing.md),
          const RegSupportFooter(),
        ],
      ),
      children: [
        const RegSection(number: 1, title: 'Host Information'),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            RegAvatarUpload(
              photo: _hostPhoto,
              onPick: () => _pickPhoto((f) => _hostPhoto = f),
            ),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: Column(
                children: [
                  _field(
                    field: 'full-name',
                    icon: Icons.person_outline_rounded,
                    label: 'Full Name *',
                    controller: _fullNameController,
                    hint: 'Enter your name',
                    capitalization: TextCapitalization.words,
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  _field(
                    field: 'contact-number',
                    icon: Icons.phone_iphone_rounded,
                    label: 'Contact Number *',
                    controller: _contactController,
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(11),
                    ],
                    hint: '0300 1234567',
                    keyboardType: TextInputType.phone,
                    verified: _contactController.text.trim().isNotEmpty,
                  ),
                  const SizedBox(height: OraSpacing.sm),
                  _field(
                    field: 'cnic-number',
                    icon: Icons.badge_outlined,
                    label: 'CNIC Number *',
                    controller: _cnicController,
                    inputFormatters: [CnicInputFormatter()],
                    hint: '35202-1234567-1',
                    keyboardType: TextInputType.number,
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        _field(
          field: 'address',
          icon: Icons.location_on_outlined,
          label: 'Address *',
          controller: _addressController,
          hint: 'Enter your address',
          capitalization: TextCapitalization.sentences,
        ),
        const SizedBox(height: OraSpacing.lg),
        const RegSection(number: 2, title: 'Property Information'),
        RegRow(
          children: [
            RegDropdownTile(
              tileKey: const ValueKey('rental-property-type'),
              icon: Icons.home_work_outlined,
              label: 'Property Type *',
              value: _propertyType,
              placeholder: 'Hotel',
              errorText: _errors['propertyType'],
              onTap: () => _pick(
                'propertyType',
                'Property type',
                _propertyTypes,
                (v) => _propertyType = v,
                selected: _propertyType,
              ),
            ),
            _field(
              field: 'property-name',
              icon: Icons.apartment_rounded,
              label: 'Property Name *',
              controller: _propertyNameController,
              hint: 'Grand View Hotel',
              capitalization: TextCapitalization.words,
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        // Location gets its own full-width row — squeezed into the triple
        // row above, the label wrapped vertically and the field was
        // unusable. Room here for the map-pick affordance too.
        _field(
          field: 'location',
          icon: Icons.location_on_outlined,
          label: 'Location *',
          controller: _locationController,
          hint: 'e.g. Bahria Town, Lahore',
          capitalization: TextCapitalization.words,
          trailing: IconButton(
            icon: const Icon(
              Icons.my_location_rounded,
              size: 18,
              color: OraColors.gold,
            ),
            tooltip: 'Pick on map',
            onPressed: _pickLocationOnMap,
          ),
        ),
        const SizedBox(height: OraSpacing.sm),
        _PropertyPhotosTile(
          photos: _propertyPhotos,
          onAdd: _addPropertyPhotos,
          onRemove: (index) => setState(() => _propertyPhotos.removeAt(index)),
        ),
        const SizedBox(height: OraSpacing.sm),
        _field(
          field: 'property-details',
          icon: Icons.notes_rounded,
          label: 'Property Details',
          controller: _detailsController,
          hint: 'e.g. Luxury hotel, 2 rooms, WiFi, parking etc.',
          capitalization: TextCapitalization.sentences,
          maxLines: 4,
        ),
        const SizedBox(height: OraSpacing.lg),
        const RegSection(
          number: 3,
          title: 'Required Documents (CNIC mandatory)',
        ),
        RegRow(
          children: [
            RegUploadTile(
              onFile: _docsOnFile.contains('cnicFront'),
              key: const ValueKey('rental-upload-cnic-front'),
              title: 'CNIC Front',
              subtitle: (_cnicFront != null || _docsOnFile.contains('cnicFront'))
                  ? 'Uploaded'
                  : 'Required',
              icon: Icons.badge_outlined,
              file: _cnicFront,
              onPick: () => _pickPhoto((f) => _cnicFront = f),
            ),
            RegUploadTile(
              key: const ValueKey('rental-upload-cnic-back'),
              onFile: _docsOnFile.contains('cnicBack'),
              title: 'CNIC Back',
              subtitle: (_cnicBack != null || _docsOnFile.contains('cnicBack'))
                  ? 'Uploaded'
                  : 'Required',
              icon: Icons.badge_rounded,
              file: _cnicBack,
              onPick: () => _pickPhoto((f) => _cnicBack = f),
            ),
            RegUploadTile(
              onFile: _docsOnFile.contains('ownershipDocument'),
              title: 'Property Ownership',
              subtitle: 'Title / Agreement',
              icon: Icons.assignment_outlined,
              file: _ownershipDocument,
              onPick: () => _pickPhoto((f) => _ownershipDocument = f),
            ),
          ],
        ),
        if (_errors['cnicDocs'] != null)
          Padding(
            padding: const EdgeInsets.only(
              top: OraSpacing.xxs,
              left: OraSpacing.xs,
            ),
            child: Text(
              _errors['cnicDocs']!,
              style: OraTypography.caption(OraColors.danger),
            ),
          ),
        const SizedBox(height: OraSpacing.sm),
        RegRow(
          children: [
            RegUploadTile(
              onFile: _docsOnFile.contains('businessLicense'),
              title: 'Business License',
              subtitle: 'Optional',
              icon: Icons.workspace_premium_outlined,
              file: _businessLicense,
              onPick: () => _pickPhoto((f) => _businessLicense = f),
            ),
          ],
        ),
      ],

    );
  }
}


/// Property photos picker — up to 4 images with thumbnail previews and
/// per-photo removal. Replaces the old single-shot upload tile: hosts
/// showcase the place properly, and the backend stores the array under
/// documents.propertyPhotos.
class _PropertyPhotosTile extends StatelessWidget {
  const _PropertyPhotosTile({
    required this.photos,
    required this.onAdd,
    required this.onRemove,
  });

  final List<XFile> photos;
  final VoidCallback onAdd;
  final ValueChanged<int> onRemove;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.surface,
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
                  'Property Photos',
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
              ),
              Text(
                '${photos.length}/4',
                style: OraTypography.caption(OraColors.textMuted),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            'Add good quality photos — up to 4',
            style: OraTypography.caption(OraColors.textMuted),
          ),
          const SizedBox(height: OraSpacing.xs),
          SizedBox(
            height: 84,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (var i = 0; i < photos.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(right: OraSpacing.xs),
                    child: Stack(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(
                            OraRadius.input,
                          ),
                          child: Image.file(
                            File(photos[i].path),
                            width: 84,
                            height: 84,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          top: 2,
                          right: 2,
                          child: GestureDetector(
                            onTap: () => onRemove(i),
                            child: const CircleAvatar(
                              radius: 10,
                              backgroundColor: OraColors.photoScrim,
                              child: Icon(
                                Icons.close_rounded,
                                size: 13,
                                color: OraColors.onPhoto,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                if (photos.length < 4)
                  GestureDetector(
                    onTap: onAdd,
                    child: Container(
                      width: 84,
                      height: 84,
                      decoration: BoxDecoration(
                        color: OraColors.primaryMuted.withValues(alpha: 0.3),
                        borderRadius: BorderRadius.circular(
                          OraRadius.input,
                        ),
                        border: Border.all(
                          color: OraColors.goldSoft.withValues(alpha: 0.5),
                        ),
                      ),
                      child: const Icon(
                        Icons.add_photo_alternate_outlined,
                        size: 28,
                        color: OraColors.goldSoft,
                      ),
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
