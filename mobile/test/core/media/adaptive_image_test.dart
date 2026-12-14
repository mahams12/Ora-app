import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/core/media/adaptive_image.dart';

void main() {
  final dataUrl =
      'data:image/jpeg;base64,${base64Encode(Uint8List.fromList(List<int>.filled(32, 7)))}';

  test('repeated resolution of the same data-url reuses identical bytes', () {
    final first = adaptiveImageProvider(dataUrl) as MemoryImage;
    final second = adaptiveImageProvider(dataUrl) as MemoryImage;
    expect(identical(first.bytes, second.bytes), isTrue,
        reason: 'fresh byte arrays bust the Flutter image cache and cause flicker');
    expect(first, equals(second));
  });

  test('network urls produce NetworkImage', () {
    expect(adaptiveImageProvider('https://x.test/a.jpg'), isA<NetworkImage>());
  });

  test('malformed input yields null without throwing', () {
    expect(adaptiveImageProvider(null), isNull);
    expect(adaptiveImageProvider(''), isNull);
    expect(adaptiveImageProvider('data:image/jpeg;base64,'), isNull);
    expect(adaptiveImageProvider('ftp://x'), isNull);
  });
}
