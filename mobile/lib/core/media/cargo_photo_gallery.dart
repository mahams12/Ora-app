import 'package:flutter/material.dart';

import 'adaptive_image.dart';

/// Cargo photo gallery — thumbnail strip with loading/error states and a
/// tap-to-open full-screen swipeable preview. Photos are base64 data-urls
/// (possibly large); decoding is bounded by the backend ≤600KB total cap.
class CargoPhotoGallery extends StatelessWidget {
  const CargoPhotoGallery({
    super.key,
    required this.photos,
    this.thumbSize = 72,
  });

  final List<String> photos;
  final double thumbSize;

  @override
  Widget build(BuildContext context) {
    if (photos.isEmpty) return const SizedBox.shrink();
    return SizedBox(
      height: thumbSize,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: photos.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (context, index) => _CargoPhotoThumb(
          url: photos[index],
          size: thumbSize,
          onTap: () => _openFullScreen(context, index),
        ),
      ),
    );
  }

  void _openFullScreen(BuildContext context, int initialIndex) {
    Navigator.of(context, rootNavigator: true).push(
      PageRouteBuilder<void>(
        opaque: true,
        barrierColor: Colors.black,
        pageBuilder: (_, __, ___) =>
            _CargoPhotoFullScreen(photos: photos, initialIndex: initialIndex),
      ),
    );
  }
}

class _CargoPhotoThumb extends StatelessWidget {
  const _CargoPhotoThumb({
    required this.url,
    required this.size,
    required this.onTap,
  });

  final String url;
  final double size;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: Container(
          width: size,
          height: size,
          color: Colors.black12,
          child: AdaptiveImage(
            url: url,
            width: size,
            height: size,
            fit: BoxFit.cover,
            loadingBuilder: (context, child, progress) {
              if (progress == null) return child;
              return const Center(
                child: SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              );
            },
            errorBuilder: (_, __, ___) => const Center(
              child: Icon(Icons.broken_image_outlined, size: 22),
            ),
          ),
        ),
      ),
    );
  }
}

class _CargoPhotoFullScreen extends StatefulWidget {
  const _CargoPhotoFullScreen({
    required this.photos,
    required this.initialIndex,
  });

  final List<String> photos;
  final int initialIndex;

  @override
  State<_CargoPhotoFullScreen> createState() => _CargoPhotoFullScreenState();
}

class _CargoPhotoFullScreenState extends State<_CargoPhotoFullScreen> {
  late final PageController _controller;
  late int _index;

  @override
  void initState() {
    super.initState();
    _index = widget.initialIndex;
    _controller = PageController(initialPage: widget.initialIndex);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        elevation: 0,
        title: Text('${_index + 1} / ${widget.photos.length}'),
      ),
      body: PageView.builder(
        controller: _controller,
        itemCount: widget.photos.length,
        onPageChanged: (i) => setState(() => _index = i),
        itemBuilder: (context, index) => LayoutBuilder(
          builder: (context, constraints) => InteractiveViewer(
            maxScale: 4,
            child: SizedBox(
              width: constraints.maxWidth,
              height: constraints.maxHeight,
              child: AdaptiveImage(
                url: widget.photos[index],
                width: constraints.maxWidth,
                height: constraints.maxHeight,
                fit: BoxFit.contain,
              loadingBuilder: (context, child, progress) {
                if (progress == null) return child;
                return const Center(
                  child: CircularProgressIndicator(color: Colors.white),
                );
              },
              errorBuilder: (_, __, ___) => const Icon(
                Icons.broken_image_outlined,
                color: Colors.white54,
                size: 64,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Extracts the photo list from a cargo projection map — never throws,
/// non-string entries dropped.
List<String> cargoPhotosOf(Map<String, Object?> cargo) {
  final raw = cargo['photos'];
  if (raw is! List) return const [];
  return raw
      .whereType<String>()
      .map((s) => s.trim())
      .where((s) => s.isNotEmpty)
      .toList(growable: false);
}
