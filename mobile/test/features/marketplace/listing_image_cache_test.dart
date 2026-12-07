import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:ora/features/marketplace/data/listing_image_cache.dart';

String makeDataUrl({int width = 8, int height = 8, int seed = 0}) {
  final image = img.Image(width: width, height: height);
  // Noise pixels keyed by seed — guarantees distinct JPEG content per seed
  // so tests never depend on encoder quantization edge cases.
  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      img.drawPixel(
        image,
        x,
        y,
        img.ColorRgb8((x * 31 + seed * 17) % 255, (y * 13 + seed) % 255, (x + y + seed * 7) % 255),
      );
    }
  }
  final jpeg = img.encodeJpg(image, quality: 80);
  return 'data:image/jpeg;base64,${base64Encode(jpeg)}';
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  final cache = ListingImageCache.instance;

  setUp(() {
    tempDir = Directory.systemTemp.createTempSync('imgcache_test');
    cache.reset();
    cache.overrideDirectory(tempDir);
  });

  tearDown(() {
    if (tempDir.existsSync()) tempDir.deleteSync(recursive: true);
    cache.reset();
  });

  test('sharedBytes returns the identical instance for identical content', () {
    final url = makeDataUrl();
    final first = cache.sharedBytes(url);
    final second = cache.sharedBytes(url);
    expect(identical(first, second), isTrue);
    expect(cache.memoryMisses, 1);
    expect(cache.memoryHits, 1);
  });

  test('different content yields different cache entries (invalidation)', () {
    final a = cache.sharedBytes(makeDataUrl(seed: 1));
    final b = cache.sharedBytes(makeDataUrl(seed: 2, width: 12));
    expect(identical(a, b), isFalse);
    expect(cache.memoryMisses, 2);
  });

  test('disk layer writes content-hash files and serves cache hits', () async {
    final url = makeDataUrl(seed: 3);
    final bytes = await cache.bytesFor(url);
    final key = ListingImageCache.keyFor(url);
    expect(File('${tempDir.path}/$key').existsSync(), isTrue);

    // Cold memory, warm disk — bytes still resolve without re-decode logic.
    cache.reset();
    cache.overrideDirectory(tempDir);
    final again = await cache.bytesFor(url);
    expect(again.length, bytes.length);
  });

  test('disk cache survives memory reset (offline/cross-session reuse)', () async {
    final url = makeDataUrl(seed: 4);
    await cache.bytesFor(url);
    cache.reset(); // memory wiped — simulates a fresh session
    cache.overrideDirectory(tempDir);
    final bytes = await cache.bytesFor(url);
    expect(bytes, isNotEmpty);
    // Re-accessing keeps it most-recently-used (file mtime touched).
    final key = ListingImageCache.keyFor(url);
    expect(File('${tempDir.path}/$key').existsSync(), isTrue);
  });

  test('replaced image content produces a different key — automatic invalidation', () {
    final before = ListingImageCache.keyFor(makeDataUrl(seed: 5));
    final after = ListingImageCache.keyFor(makeDataUrl(seed: 6, width: 16));
    expect(before, isNot(equals(after)));
  });
}
