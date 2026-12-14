import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../../marketplace/data/listing_photo_codec.dart';

/// Shared registration-document pipeline — used by BOTH the service-vendor
/// and rental-host registration forms so the two never drift apart again.
///
/// Documents are not always photos: a CNIC scan or ownership agreement may
/// live in the file manager as a PDF. Picking therefore uses the system file
/// picker (any folder) filtered to images + PDFs rather than the gallery-only
/// image picker.

/// Picks a single document file (jpeg/png/webp/pdf) from anywhere on the
/// device. Returns null when the user cancels or the picker is unavailable.
Future<XFile?> pickRegDocument() async {
  try {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
      withData: false,
    );
    final path = result?.files.single.path;
    if (path == null) return null;
    return XFile(path);
  } catch (_) {
    return null;
  }
}

bool _looksLikePdf(String path) => path.toLowerCase().endsWith('.pdf');

/// PDFs cannot be compressed client-side — they pass through with a size cap
/// matching the backend validator (250KB decoded).
const maxPdfBytes = 250 * 1024;

/// Thrown when a PDF exceeds the pass-through budget — surfaced verbatim so
/// the user knows exactly why the document was rejected.
class DocumentBudgetException implements Exception {
  const DocumentBudgetException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Injectable encoder — production encodes for real; widget tests substitute
/// a constant because real file I/O cannot complete inside the fake-async
/// test zone.
typedef RegistrationDocumentEncoder = Future<String> Function(XFile file);
RegistrationDocumentEncoder encodeRegistrationDocument = encodeRegDocumentReal;

/// Encodes a picked document into the data URL the backend stores:
/// images are compressed through the bounded listing codec; PDFs pass
/// through as base64 within the PDF byte budget.
Future<String> encodeRegDocumentReal(XFile file) async {
  if (_looksLikePdf(file.path)) {
    final bytes = await File(file.path).readAsBytes();
    if (bytes.length > maxPdfBytes) {
      throw const DocumentBudgetException(
        'This PDF is too large — please use one under 250KB.',
      );
    }
    return 'data:application/pdf;base64,${base64Encode(bytes)}';
  }
  return encodeListingPhoto(file);
}

/// Auto-formats CNIC input as 35202-1234567-1 while typing — digits only,
/// hard-capped at 13 digits (15 chars with dashes), so an over-long or
/// non-numeric CNIC can never be entered in the first place. Shared by the
/// service-vendor and rental-host registration forms.
class CnicInputFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final digits = newValue.text.replaceAll(RegExp(r'\D'), '');
    final capped = digits.length > 13 ? digits.substring(0, 13) : digits;
    final buf = StringBuffer();
    for (var i = 0; i < capped.length; i++) {
      if (i == 5 || i == 12) buf.write('-');
      buf.write(capped[i]);
    }
    final text = buf.toString();
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: text.length),
    );
  }
}
