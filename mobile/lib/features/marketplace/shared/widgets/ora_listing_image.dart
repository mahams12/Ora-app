import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../data/listing_image_cache.dart';

/// Shared listing image widget for Rental + Services — one cache-aware
/// pipeline everywhere a listing photo renders.
///
/// Accepts either a base64 data URL (the Firestore-native format) or an
/// http(s) URL (forward-compatible). Data URLs resolve through the shared
/// content-addressed LRU disk cache so the same photo is never decoded
/// twice across cards, galleries or sessions. While bytes load a
/// placeholder is shown; failures degrade to [fallback] rather than
/// throwing inside a build.
class OraListingImage extends StatefulWidget {
  const OraListingImage({
    super.key,
    required this.source,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.cacheWidth,
    this.placeholder,
    this.fallback,
    this.filterQuality = FilterQuality.medium,
  });

  /// Base64 data URL or http(s) URL — null/empty renders [fallback].
  final String? source;
  final BoxFit fit;
  final double? width;
  final double? height;
  final int? cacheWidth;
  final Widget? placeholder;
  final Widget? fallback;
  final FilterQuality filterQuality;

  @override
  State<OraListingImage> createState() => _OraListingImageState();
}

class _OraListingImageState extends State<OraListingImage> {
  Future<Uint8List>? _future;
  String? _forSource;

  @override
  Widget build(BuildContext context) {
    final source = widget.source;
    final fallback = widget.fallback ?? const SizedBox.shrink();
    if (source == null || source.isEmpty) return fallback;

    if (source.startsWith('http://') || source.startsWith('https://')) {
      return Image.network(
        source,
        fit: widget.fit,
        width: widget.width,
        height: widget.height,
        cacheWidth: widget.cacheWidth,
        filterQuality: widget.filterQuality,
        loadingBuilder: (context, child, progress) =>
            progress == null ? child : (widget.placeholder ?? fallback),
        errorBuilder: (_, __, ___) => fallback,
      );
    }

    if (_future == null || _forSource != source) {
      _forSource = source;
      _future = ListingImageCache.instance.bytesFor(source);
    }
    return FutureBuilder<Uint8List>(
      future: _future,
      builder: (context, snap) {
        final bytes = snap.data;
        if (bytes == null) {
          return widget.placeholder ?? fallback;
        }
        return Image.memory(
          bytes,
          fit: widget.fit,
          width: widget.width,
          height: widget.height,
          cacheWidth: widget.cacheWidth,
          filterQuality: widget.filterQuality,
          errorBuilder: (_, __, ___) => fallback,
        );
      },
    );
  }
}
