import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

/// Crash/back-navigation-safe form draft persistence.
///
/// Listing forms are long — a vendor who accidentally backs out (or gets
/// interrupted by a call) previously lost everything. Drafts are plain
/// non-sensitive form data (no documents, no credentials), so
/// SharedPreferences is appropriate; the secure store stays reserved for
/// session material.
class FormDraftStore {
  FormDraftStore._();

  static const _prefix = 'form_draft_v1:';

  static Future<void> save(String formKey, Map<String, dynamic> draft) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('$_prefix$formKey', jsonEncode(draft));
  }

  static Future<Map<String, dynamic>?> load(String formKey) async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('$_prefix$formKey');
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  static Future<void> clear(String formKey) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('$_prefix$formKey');
  }
}
