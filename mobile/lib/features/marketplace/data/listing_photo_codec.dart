import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:image/image.dart' as img;
import 'package:image_picker/image_picker.dart';

/// Compresses picked photos into JPEG data URLs the backend stores inline in
/// the Firestore listing document.
///
/// Budget math (shared with the backend validators — do not loosen one
/// without the other): at most [maxPhotos] photos, worst case
/// [maxPhotoBytes] each, plus the [maxCoverThumbBytes] cover thumbnail and
/// ~5KB of listing fields must stay under Firestore's 1 MiB document limit
/// with headroom. 6 × 90KB + 24KB + 5KB ≈ 569KB — comfortable.
const maxPhotos = 6;
const maxPhotoBytes = 90 * 1024;
const maxCoverThumbBytes = 24 * 1024;
const maxImageTotalBytes = 600 * 1024;
const _maxEdge = 1280;
const _coverEdge = 320;

/// Thrown when the photo set cannot fit the per-listing budget even after
/// maximum compression — the form surfaces this verbatim so vendors know
/// exactly why a photo was rejected instead of a silent Firestore failure.
class PhotoBudgetException implements Exception {
  const PhotoBudgetException(this.message);
  final String message;
  @override
  String toString() => message;
}

int _decodedBytes(String dataUrl) {
  final comma = dataUrl.indexOf(',');
  final b64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
  return (b64.length * 3) ~/ 4;
}

img.Image _decodeAndResize(Uint8List bytes, int maxEdge) {
  final decoded = img.decodeImage(bytes);
  if (decoded == null) {
    throw const FormatException('Unsupported image file.');
  }
  if (decoded.width <= maxEdge && decoded.height <= maxEdge) return decoded;
  return img.copyResize(
    decoded,
    width: decoded.width >= decoded.height ? maxEdge : null,
    height: decoded.height > decoded.width ? maxEdge : null,
  );
}

String _encodeWithin(img.Image resized, int targetBytes) {
  for (final quality in [72, 60, 48, 36, 28, 20]) {
    final jpeg = img.encodeJpg(resized, quality: quality);
    if (jpeg.length <= targetBytes || quality == 20) {
      return 'data:image/jpeg;base64,${base64Encode(jpeg)}';
    }
  }
  throw const FormatException('Could not compress image.');
}

/// Compresses one picked photo to a bounded JPEG data URL.
Future<String> encodeListingPhoto(XFile file) async {
  final bytes = await File(file.path).readAsBytes();
  return _encodeWithin(_decodeAndResize(bytes, _maxEdge), maxPhotoBytes);
}

/// Small cover thumbnail for browse/card payloads — keeps list responses
/// light while the full photo set is detail-only.
Future<String> encodeCoverThumb(XFile file) async {
  final bytes = await File(file.path).readAsBytes();
  return _encodeWithin(_decodeAndResize(bytes, _coverEdge), maxCoverThumbBytes);
}

/// Encodes the picked photos with a hard total budget: if the combined set
/// would exceed [maxImageTotalBytes] the largest photos are re-compressed
/// harder; if it still does not fit a [PhotoBudgetException] is thrown so
/// the vendor gets a clear message instead of a failed Firestore write.
/// [onProgress] fires after each photo with (done, total) for the UI.
Future<List<String>> encodeListingPhotos(
  List<XFile> files, {
  void Function(int done, int total)? onProgress,
}) async {
  final picked = files.take(maxPhotos).toList();
  final out = <String>[];
  for (var i = 0; i < picked.length; i++) {
    out.add(await encodeListingPhoto(picked[i]));
    onProgress?.call(i + 1, picked.length);
  }
  var total = out.fold<int>(0, (sum, p) => sum + _decodedBytes(p));
  if (total > maxImageTotalBytes) {
    // Re-encode hardest first — descending size order — at the floor quality.
    final order = List<int>.generate(out.length, (i) => i)
      ..sort((a, b) => out[b].length.compareTo(out[a].length));
    for (final idx in order) {
      if (total <= maxImageTotalBytes) break;
      final bytes = await File(picked[idx].path).readAsBytes();
      final resized = _decodeAndResize(bytes, 960);
      final harder = 'data:image/jpeg;base64,${base64Encode(img.encodeJpg(resized, quality: 20))}';
      total += _decodedBytes(harder) - _decodedBytes(out[idx]);
      out[idx] = harder;
    }
  }
  if (total > maxImageTotalBytes) {
    throw const PhotoBudgetException(
      'These photos are too detailed to fit together — remove one or two '
      'photos, or choose simpler images, and try again.',
    );
  }
  return out;
}

/// Validates the COMBINED photo set (existing server photos + newly encoded
/// ones) against the backend budget — call before submit so nothing is
/// silently lost server-side.
void assertPhotoBudget(List<String> photos) {
  if (photos.length > maxPhotos) {
    throw PhotoBudgetException(
      'A listing can have at most $maxPhotos photos — remove '
      '${photos.length - maxPhotos} first.',
    );
  }
  final total = photos.fold<int>(0, (sum, p) => sum + _decodedBytes(p));
  if (total > maxImageTotalBytes) {
    throw const PhotoBudgetException(
      'These photos are too large together — remove one or two and try again.',
    );
  }
}

/// Cover thumbnail from an already-encoded data URL (edit flow, where the
/// first photo may be a server-side existing image rather than a new pick).
Future<String> encodeCoverThumbFromDataUrl(String dataUrl) async {
  final comma = dataUrl.indexOf(',');
  final bytes = base64Decode(dataUrl.substring(comma + 1));
  return _encodeWithin(_decodeAndResize(bytes, _coverEdge), maxCoverThumbBytes);
}
