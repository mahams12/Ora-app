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

/// Normalises an E.164 Pakistani number to the local 11-digit form;
/// anything else is passed through untouched so the user can correct it.
String _toLocalContact(String? phone) {
  if (phone == null) return '';
  if (phone.startsWith('+92') && phone.length == 13) {
    return '0${phone.substring(3)}';
  }
  return phone;
}


const _businessTypes = ['Individual', 'Company'];
const _serviceAreas = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
];
const _experienceOptions = [
  'Less than 1 year',
  '1 – 3 years',
  '3+ Years',
  '5+ Years',
  '10+ Years',
];

/// Canonical catalogue ids (assets/marketplace/catalogue_v1.json → services).
/// The backend validates registration categories against these exact ids.
const _categories = [
  (id: 'home_repair', label: 'Home Repair', icon: Icons.plumbing_rounded),
  (id: 'cleaning', label: 'Cleaning', icon: Icons.cleaning_services_rounded),
  (id: 'pest_control', label: 'Pest Control', icon: Icons.pest_control_rounded),
  (id: 'beauty', label: 'Beauty & Care', icon: Icons.spa_rounded),
  (
    id: 'solar_garden_property',
    label: 'Solar & Garden',
    icon: Icons.yard_rounded,
  ),
  (
    id: 'professional',
    label: 'Professional',
    icon: Icons.business_center_rounded,
  ),
  (id: 'education', label: 'Education', icon: Icons.school_rounded),
  (
    id: 'health',
    label: 'Health & Pharmacy',
    icon: Icons.favorite_outline_rounded,
  ),
  (id: 'family_pet', label: 'Family & Pets', icon: Icons.pets_rounded),
  (id: 'automobile', label: 'Automobile', icon: Icons.directions_car_rounded),
  (id: 'daily_life', label: 'Daily Life', icon: Icons.home_rounded),
];

/// Service-provider (vendor) registration — business details, selectable
/// service categories, area/experience and documents per the services
/// registration design. Submits server-side via
/// POST /v1/auth/vendor-application (status → pending).
class ServiceVendorRegistrationView extends ConsumerStatefulWidget {
  const ServiceVendorRegistrationView({super.key});

  @override
  ConsumerState<ServiceVendorRegistrationView> createState() =>
      _ServiceVendorRegistrationViewState();
}

class _ServiceVendorRegistrationViewState
    extends ConsumerState<ServiceVendorRegistrationView> {
  late final TextEditingController _businessNameController;
  late final TextEditingController _contactController;
  late final TextEditingController _fullNameController;
  final _cnicController = TextEditingController();
  final _addressController = TextEditingController();
  double? _pickedLat;
  double? _pickedLng;
  final _aboutController = TextEditingController();
  final Map<String, String> _errors = {};

  String? _businessType;
  String? _serviceArea;
  String? _experience;
  final Set<String> _selectedCategories = {};
  XFile? _cnicFront;
  XFile? _cnicBack;
  XFile? _businessLicense;
  XFile? _servicePhotos;
  bool _submitting = false;
  String? _submitError;

  /// Documents already stored with a previous submission of this
  /// application (server-side) — the vendor may replace them but does not
  /// have to re-upload them on every resubmission round.
  final Set<String> _docsOnFile = {};

  @override
  void initState() {
    super.initState();
    // No account-derived defaults: the form starts empty for a first-time
    // application, and resubmissions are restored from the previously
    // submitted application itself — never from the account profile.
    _businessNameController = TextEditingController();
    _contactController = TextEditingController();
    _fullNameController = TextEditingController();
    _loadPriorApplication();
  }

  /// GET /vendors/service/application-status → restore every field the
  /// vendor submitted before, so review rounds (info_requested / rejected)
  /// never force retyping. Silent no-op for first-time registrations.
  Future<void> _loadPriorApplication() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.get<Map<String, dynamic>>(
        '/vendors/service/application-status',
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

        // CNIC is stored digit-only server-side; restore the dashed form
        // the field validates against.
        final cnic = str('cnicNumber')?.replaceAll('-', '') ?? '';
        if (cnic.length == 13) {
          _cnicController.text =
              '${cnic.substring(0, 5)}-${cnic.substring(5, 12)}-${cnic.substring(12)}';
        }
        _fullNameController.text = str('legalName') ?? str('displayName') ?? '';
        _businessNameController.text = str('businessName') ?? '';
        _contactController.text = _toLocalContact(str('phone'));
        _addressController.text = str('businessAddress') ?? '';
        _aboutController.text = str('about') ?? '';
        final bt = str('businessType');
        if (bt != null &&
            _businessTypes.any((o) => o.toLowerCase() == bt.toLowerCase())) {
          _businessType = _businessTypes.firstWhere(
            (o) => o.toLowerCase() == bt.toLowerCase(),
          );
        }
        final exp = str('experience');
        if (exp != null && _experienceOptions.contains(exp)) {
          _experience = exp;
        }
        final areas = app['serviceAreas'];
        final city = str('city');
        final areaCandidate =
            city ?? (areas is List && areas.isNotEmpty ? '${areas.first}' : null);
        if (areaCandidate != null && _serviceAreas.contains(areaCandidate)) {
          _serviceArea = areaCandidate;
        }
        final cats = app['serviceCategories'];
        if (cats is List) {
          for (final c in cats) {
            if (c is String && _categories.any((cat) => cat.id == c)) {
              _selectedCategories.add(c);
            }
          }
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
    _businessNameController.dispose();
    _contactController.dispose();
    _fullNameController.dispose();
    _cnicController.dispose();
    _addressController.dispose();
    _aboutController.dispose();
    super.dispose();
  }

  void _changed(String field) => setState(() => _errors.remove(field));

  bool _validate() {
    _errors.clear();
    if (_fullNameController.text.trim().length < 2) {
      _errors['fullName'] = 'Enter your full legal name.';
    }
    if (!RegExp(r'^\d{5}-?\d{7}-?\d$')
        .hasMatch(_cnicController.text.trim())) {
      _errors['cnicNumber'] = 'Enter CNIC as 35202-1234567-1.';
    }
    if (_businessNameController.text.trim().length < 2) {
      _errors['businessName'] = 'Enter your business name.';
    }
    final contactDigits = _contactController.text.trim();
    if (!RegExp(r'^\d{10,11}$').hasMatch(contactDigits)) {
      _errors['contactNumber'] = 'Enter your 11-digit mobile number.';
    }
    if (_addressController.text.trim().length < 4) {
      _errors['businessAddress'] = 'Enter your business address.';
    }
    if (_businessType == null) {
      _errors['businessType'] = 'Select a business type.';
    }
    if (_selectedCategories.isEmpty) {
      _errors['categories'] = 'Select at least one service category.';
    }
    if (_serviceArea == null) {
      _errors['serviceArea'] = 'Select a service area.';
    }
    if (_experience == null) {
      _errors['experience'] = 'Select your experience.';
    }
    if (_cnicFront == null && !_docsOnFile.contains('cnicFront')) {
      _errors['cnicFront'] = 'Upload the front of your CNIC.';
    }
    if (_cnicBack == null && !_docsOnFile.contains('cnicBack')) {
      _errors['cnicBack'] = 'Upload the back of your CNIC.';
    }
    if (_servicePhotos == null && !_docsOnFile.contains('servicePhoto')) {
      _errors['servicePhotos'] = 'Upload a photo of your shop or work.';
    }
    setState(() {});
    return _errors.isEmpty;
  }

  Future<void> _pickAddressOnMap() async {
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
        _addressController.text = picked.label;
      }
      _errors.remove('businessAddress');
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

  static const _fieldLabels = {
    'fullName': 'full name',
    'cnicNumber': 'CNIC number',
    'businessName': 'business name',
    'contactNumber': 'contact number',
    'businessAddress': 'business address',
    'businessType': 'business type',
    'categories': 'service categories',
    'serviceArea': 'service area',
    'experience': 'experience',
    'cnicFront': 'CNIC front photo',
    'cnicBack': 'CNIC back photo',
    'servicePhotos': 'service photo',
  };

  Future<void> _submit() async {
    if (_submitting) return;
    final valid = _validate();
    if (!valid) {
      FocusScope.of(context).unfocus();
      final missing = [
        for (final entry in _fieldLabels.entries)
          if (_errors.containsKey(entry.key)) entry.value,
      ];
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text('Please complete: ${missing.join(', ')}'),
            duration: const Duration(seconds: 3),
          ),
        );
      return;
    }
    setState(() {
      _submitting = true;
      _submitError = null;
    });
    try {
      // D-02 vendor model: vendors/{uid}_service doc → pending until an
      // admin approves the registration AND its categories together.
      final cnicDigits = _cnicController.text.trim().replaceAll('-', '');
      // Encode verification documents with the same bounded JPEG codec the
      // listing photos use — backend validates type/size server-side too.
      final documents = <String, String>{
        if (_cnicFront != null)
          'cnicFront': await encodeRegistrationDocument(_cnicFront!),
        if (_cnicBack != null)
          'cnicBack': await encodeRegistrationDocument(_cnicBack!),
        if (_servicePhotos != null)
          'servicePhoto': await encodeRegistrationDocument(_servicePhotos!),
        if (_businessLicense != null)
          'businessLicense': await encodeRegistrationDocument(_businessLicense!),
      };
      await ref.read(submitVendorOnboardingUseCaseProvider).call(
        body: {
          'kind': 'service',
          'displayName': _fullNameController.text.trim(),
          'businessName': _businessNameController.text.trim(),
          'city': _serviceArea ?? 'Other',
          'serviceAreas': [if (_serviceArea != null) _serviceArea!],
          'serviceCategories': _selectedCategories.toList(),
          'businessType': _businessType,
          'experience': _experience,
          'businessAddress': _addressController.text.trim(),
          if (_aboutController.text.trim().isNotEmpty)
            'about': _aboutController.text.trim(),
          'publicContactConsent': true,
          if (documents.isNotEmpty) 'documents': documents,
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
                  'Your service provider registration is saved. The vendor '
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
      'cnic-number' => 'cnicNumber',
      'business-name' => 'businessName',
      'contact-number' => 'contactNumber',
      'business-address' => 'businessAddress',
      _ => field,
    };
    return RegFieldTile(
      fieldKey: ValueKey('vendor-$field'),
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
      title: 'Services\nRegistration',
      subtitle: 'Offer your services on ORA and grow your business!',
      heroAsset: 'assets/brand/reg_services.webp',
      footer: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: OraSpacing.sm),
          const RegInfoBanner(),
          if (_submitError != null) ...[
            const SizedBox(height: OraSpacing.sm),
            Text(
              _submitError!,
              key: const ValueKey('vendor-submit-error'),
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
        const RegSection(number: 1, title: 'Business Information'),
        RegRow(
          children: [
            _field(
              field: 'full-name',
              icon: Icons.person_outline_rounded,
              label: 'Full Name *',
              controller: _fullNameController,
              hint: 'Muhammad Ali',
              capitalization: TextCapitalization.words,
            ),
            _field(
              field: 'cnic-number',
              icon: Icons.badge_outlined,
              label: 'CNIC Number *',
              controller: _cnicController,
              hint: '35202-1234567-1',
              keyboardType: TextInputType.number,
              inputFormatters: [CnicInputFormatter()],
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        RegRow(
          children: [
            _field(
              field: 'business-name',
              icon: Icons.storefront_rounded,
              label: 'Business Name *',
              controller: _businessNameController,
              hint: 'ABC Services',
              capitalization: TextCapitalization.words,
            ),
            _field(
              field: 'contact-number',
              icon: Icons.phone_iphone_rounded,
              label: 'Contact Number *',
              controller: _contactController,
              hint: '0300 1234567',
              keyboardType: TextInputType.phone,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(11),
              ],
              verified: _contactController.text.trim().isNotEmpty,
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        RegRow(
          children: [
            _field(
              field: 'business-address',
              icon: Icons.location_on_outlined,
              label: 'Business Address *',
              controller: _addressController,
              hint: 'DHA Phase 6, Karachi',
              capitalization: TextCapitalization.sentences,
              trailing: IconButton(
                icon: const Icon(
                  Icons.my_location_rounded,
                  size: 18,
                  color: OraColors.gold,
                ),
                tooltip: 'Pick on map',
                onPressed: _pickAddressOnMap,
              ),
            ),
            RegDropdownTile(
              tileKey: const ValueKey('vendor-business-type'),
              icon: Icons.work_outline_rounded,
              label: 'Business Type *',
              value: _businessType,
              placeholder: 'Individual / Company',
              errorText: _errors['businessType'],
              onTap: () => _pick(
                'businessType',
                'Business type',
                _businessTypes,
                (v) => _businessType = v,
                selected: _businessType,
              ),
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.lg),
        const RegSection(number: 2, title: 'Service Categories'),
        if (_errors['categories'] != null)
          Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.xs),
            child: Text(
              _errors['categories']!,
              style: OraTypography.caption(OraColors.danger),
            ),
          ),
        GridView.count(
          key: const ValueKey('vendor-category-grid'),
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisCount: 5,
          mainAxisSpacing: OraSpacing.xs,
          crossAxisSpacing: OraSpacing.xs,
          childAspectRatio: 0.78,
          children: [
            for (final category in _categories)
              RegCategoryChip(
                key: ValueKey(
                  'vendor-category-${category.id}',
                ),
                label: category.label,
                icon: category.icon,
                selected: _selectedCategories.contains(category.id),
                onTap: () => setState(() {
                  if (!_selectedCategories.remove(category.id)) {
                    _selectedCategories.add(category.id);
                  }
                  _errors.remove('categories');
                }),
              ),
          ],
        ),
        const SizedBox(height: OraSpacing.lg),
        const RegSection(number: 3, title: 'Service Area & Details'),
        RegRow(
          children: [
            RegDropdownTile(
              tileKey: const ValueKey('vendor-service-area'),
              icon: Icons.location_on_outlined,
              label: 'Service Area *',
              value: _serviceArea,
              placeholder: 'Karachi',
              errorText: _errors['serviceArea'],
              onTap: () => _pick(
                'serviceArea',
                'Service area',
                _serviceAreas,
                (v) => _serviceArea = v,
                selected: _serviceArea,
              ),
            ),
            RegDropdownTile(
              tileKey: const ValueKey('vendor-experience'),
              icon: Icons.star_outline_rounded,
              label: 'Experience *',
              value: _experience,
              placeholder: '3+ Years',
              errorText: _errors['experience'],
              onTap: () => _pick(
                'experience',
                'Experience',
                _experienceOptions,
                (v) => _experience = v,
                selected: _experience,
              ),
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        _field(
          field: 'about-services',
          icon: Icons.notes_rounded,
          label: 'About Your Services',
          controller: _aboutController,
          hint: 'Tell us about your services...',
          capitalization: TextCapitalization.sentences,
          maxLines: 3,
        ),
        const SizedBox(height: OraSpacing.lg),
        const RegSection(number: 4, title: 'Documents'),
        if (_errors['cnicFront'] != null ||
            _errors['cnicBack'] != null ||
            _errors['servicePhotos'] != null)
          Padding(
            padding: const EdgeInsets.only(bottom: OraSpacing.xs),
            child: Text(
              'CNIC front, CNIC back and a service photo are required.',
              style: OraTypography.caption(OraColors.danger),
            ),
          ),
        RegRow(
          children: [
            RegUploadTile(
              onFile: _docsOnFile.contains('cnicFront'),
              key: const Key('vendor-upload-cnic-front'),
              title: 'CNIC Front *',
              subtitle: (_cnicFront != null || _docsOnFile.contains('cnicFront'))
                  ? 'Uploaded'
                  : 'Required',
              icon: Icons.badge_outlined,
              file: _cnicFront,
              onPick: () => _pickPhoto((f) {
                _cnicFront = f;
                _errors.remove('cnicFront');
              }),
            ),
            RegUploadTile(
              onFile: _docsOnFile.contains('cnicBack'),
              key: const Key('vendor-upload-cnic-back'),
              title: 'CNIC Back *',
              subtitle: (_cnicBack != null || _docsOnFile.contains('cnicBack'))
                  ? 'Uploaded'
                  : 'Required',
              icon: Icons.badge_rounded,
              file: _cnicBack,
              onPick: () => _pickPhoto((f) {
                _cnicBack = f;
                _errors.remove('cnicBack');
              }),
            ),
            RegUploadTile(
              onFile: _docsOnFile.contains('servicePhoto'),
              key: const Key('vendor-upload-service-photos'),
              title: 'Service Photos *',
              subtitle: 'Shop / Work',
              icon: Icons.photo_library_outlined,
              file: _servicePhotos,
              onPick: () => _pickPhoto((f) {
                _servicePhotos = f;
                _errors.remove('servicePhotos');
              }),
            ),
          ],
        ),
        const SizedBox(height: OraSpacing.sm),
        RegRow(
          children: [
            RegUploadTile(
              onFile: _docsOnFile.contains('businessLicense'),
              key: const Key('vendor-upload-license'),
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
