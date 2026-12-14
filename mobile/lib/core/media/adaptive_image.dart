import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';

/// Bounded cache of decoded data-url bytes. MemoryImage keys its cache on
/// the identity of the byte array, so re-decoding per build produces a new
/// array each time, busts the image cache and forces a visible re-decode
/// (flashing) on rebuild-heavy screens. Keyed by the data-url string, which
/// callers already hold in memory.
final Map<String, Uint8List> _decodedBytesCache = <String, Uint8List>{};
const int _decodedBytesCacheLimit = 64;

/// Image source resolver for the app's two photo encodings:
/// base64 `data:image/*` URLs (avatars, vehicle photos, cargo photos) and
/// plain network URLs. Never throws — malformed input yields null so the
/// caller can render its own fallback.
ImageProvider? adaptiveImageProvider(String? url) {
  if (url == null) return null;
  final trimmed = url.trim();
  if (trimmed.isEmpty) return null;
  if (trimmed.startsWith('data:image/')) {
    final comma = trimmed.indexOf(',');
    if (comma < 0 || comma + 1 >= trimmed.length) return null;
    try {
      var bytes = _decodedBytesCache[trimmed];
      if (bytes == null) {
        bytes = base64Decode(trimmed.substring(comma + 1));
        if (_decodedBytesCache.length >= _decodedBytesCacheLimit) {
          _decodedBytesCache.remove(_decodedBytesCache.keys.first);
        }
        _decodedBytesCache[trimmed] = bytes;
      }
      return MemoryImage(bytes);
    } catch (_) {
      return null;
    }
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return NetworkImage(trimmed);
  }
  return null;
}

/// Drop-in replacement for Image.network call sites that must also render
/// base64 data-urls. Falls back through [errorBuilder] exactly like
/// Image.network so existing fallback UI is preserved.
class AdaptiveImage extends StatelessWidget {
  const AdaptiveImage({
    super.key,
    required this.url,
    this.width,
    this.height,
    this.fit,
    this.errorBuilder,
    this.loadingBuilder,
  });

  final String url;
  final double? width;
  final double? height;
  final BoxFit? fit;
  final ImageErrorWidgetBuilder? errorBuilder;
  final ImageLoadingBuilder? loadingBuilder;

  @override
  Widget build(BuildContext context) {
    final provider = adaptiveImageProvider(url);
    if (provider == null) {
      final fallback = errorBuilder?.call(
        context,
        'unsupported image source',
        null,
      );
      return fallback ?? SizedBox(width: width, height: height);
    }
    return Image(
      image: provider,
      width: width,
      height: height,
      fit: fit,
      gaplessPlayback: true,
      errorBuilder: errorBuilder,
      loadingBuilder: loadingBuilder,
    );
  }
}
