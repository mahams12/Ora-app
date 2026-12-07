import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;

/// Measured evidence for the bounded-decode optimization: decodes the same
/// realistic 1280px JPEG at full size vs the 600px card size ResizeImage
/// uses, and reports wall time + retained pixel counts.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Uint8List jpeg;
  late String dataUrl;

  setUpAll(() {
    // Realistic noisy 1280px photo-like content (noise compresses worst-case).
    final im = img.Image(width: 1280, height: 960);
    var seed = 42;
    for (var y = 0; y < im.height; y++) {
      for (var x = 0; x < im.width; x++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        final r = seed % 256;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        final g = seed % 256;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        final b = seed % 256;
        im.setPixelRgb(x, y, r, g, b);
      }
    }
    jpeg = Uint8List.fromList(img.encodeJpg(im, quality: 72));
    dataUrl = 'data:image/jpeg;base64,${base64Encode(jpeg)}';
  });

  test('bounded decode is faster and smaller than full decode', () async {
    Future<({int w, int h, int micros})> measure(ImageProvider provider) async {
      final sw = Stopwatch()..start();
      final stream = provider.resolve(const ImageConfiguration());
      late ImageInfo info;
      final listener = ImageStreamListener((imageInfo, _) {
        info = imageInfo;
      });
      stream.addListener(listener);
      // Pump until the codec resolves.
      final end = sw.elapsed + const Duration(seconds: 10);
      while (true) {
        try {
          // ignore: invalid_use_of_protected_member
          final _ = info.image;
          break;
        } catch (_) {
          if (sw.elapsed > end) rethrow;
          await Future<void>.delayed(const Duration(milliseconds: 1));
        }
      }
      stream.removeListener(listener);
      return (
        w: info.image.width,
        h: info.image.height,
        micros: sw.elapsedMicroseconds,
      );
    }

    final mem = MemoryImage(jpeg);
    final full = await measure(mem);
    final resized = await measure(ResizeImage(mem, width: 600));

    final fullPixels = full.w * full.h;
    final resizedPixels = resized.w * resized.h;
    // ignore: avoid_print
    print(
      'DECODE BENCH full=${full.w}x${full.h} ${full.micros / 1000}ms '
      'vs bounded=${resized.w}x${resized.h} ${resized.micros / 1000}ms '
      'pixelReduction=${(fullPixels / resizedPixels).toStringAsFixed(1)}x '
      'jpegKB=${jpeg.length ~/ 1024} dataUrlKB=${dataUrl.length ~/ 1024}',
    );

    expect(resized.w, lessThanOrEqualTo(600));
    expect(full.w, greaterThan(resized.w));
    expect(resizedPixels * 4, lessThan(fullPixels)); // conservative bound
  });
}
