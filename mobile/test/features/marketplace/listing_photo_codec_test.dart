import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:image_picker/image_picker.dart';
import 'package:ora/features/marketplace/data/listing_photo_codec.dart';

Future<XFile> makePhoto({
  int width = 2000,
  int height = 1500,
  bool noisy = true,
}) async {
  final image = img.Image(width: width, height: height);
  // Fill with noise so JPEG compression is realistic (worst case).
  if (noisy) {
    for (var y = 0; y < height; y += 4) {
      for (var x = 0; x < width; x += 4) {
        img.drawPixel(
          image,
          x,
          y,
          img.ColorRgb8((x * y) % 255, (x + y) % 255, (x * 7) % 255),
        );
      }
    }
  } else {
    img.fill(image, color: img.ColorRgb8(120, 140, 160));
  }
  final png = img.encodePng(image);
  final file = File(
    '${Directory.systemTemp.createTempSync('codec_test').path}/photo.png',
  )..writeAsBytesSync(png);
  return XFile(file.path);
}

int decodedBytes(String dataUrl) {
  final b64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
  return base64Decode(b64).length;
}

void main() {
  test('encodeListingPhoto produces bounded jpeg data URL preserving aspect', () async {
    final file = await makePhoto(width: 2400, height: 1200);
    final out = await encodeListingPhoto(file);
    expect(out.startsWith('data:image/jpeg;base64,'), isTrue);
    expect(decodedBytes(out), lessThanOrEqualTo(maxPhotoBytes + 1024));
    // Aspect ratio preserved: 2:1 source stays 2:1.
    final bytes = base64Decode(out.substring(out.indexOf(',') + 1));
    final decoded = img.decodeImage(bytes)!;
    expect(decoded.width / decoded.height, closeTo(2.0, 0.05));
    expect(decoded.width, lessThanOrEqualTo(1280));
  });

  test('cover thumb is small enough for browse payloads', () async {
    final file = await makePhoto();
    final thumb = await encodeCoverThumb(file);
    expect(decodedBytes(thumb), lessThanOrEqualTo(maxCoverThumbBytes + 512));
    final bytes = base64Decode(thumb.substring(thumb.indexOf(',') + 1));
    final decoded = img.decodeImage(bytes)!;
    expect(decoded.width <= 320 && decoded.height <= 320, isTrue);
  });

  test('six photos stay inside the 600KB total document budget', () async {
    final files = [for (var i = 0; i < 6; i++) await makePhoto(width: 1600, height: 1200)];
    final encoded = await encodeListingPhotos(files);
    final total = encoded.fold<int>(0, (sum, p) => sum + decodedBytes(p));
    expect(encoded.length, 6);
    expect(total, lessThanOrEqualTo(maxImageTotalBytes));
  });

  test('assertPhotoBudget rejects more than six photos', () {
    final tiny = 'data:image/jpeg;base64,${base64Encode(List.filled(100, 1))}';
    expect(
      () => assertPhotoBudget(List.filled(7, tiny)),
      throwsA(isA<PhotoBudgetException>()),
    );
  });

  test('assertPhotoBudget rejects over-budget combined sets', () {
    // Simulate ~700KB of photos (e.g. pre-existing larger photos in edit).
    final big = 'data:image/jpeg;base64,${base64Encode(List.filled(120 * 1024, 7))}';
    expect(
      () => assertPhotoBudget(List.filled(6, big)),
      throwsA(isA<PhotoBudgetException>()),
    );
  });

  test('assertPhotoBudget accepts a realistic encoded set', () {
    final small = 'data:image/jpeg;base64,${base64Encode(List.filled(85 * 1024, 3))}';
    expect(() => assertPhotoBudget(List.filled(6, small)), returnsNormally);
  });

  test('cover thumb can regenerate from an existing data URL (edit flow)', () async {
    final file = await makePhoto();
    final full = await encodeListingPhoto(file);
    final thumb = await encodeCoverThumbFromDataUrl(full);
    expect(decodedBytes(thumb), lessThanOrEqualTo(maxCoverThumbBytes + 512));
  });
}
