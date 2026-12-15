import 'package:flutter/material.dart';

import '../../../core/media/adaptive_image.dart';
import '../ora_colors.dart';
import '../ora_typography.dart';

/// Circular profile avatar — shows the stored photo when [avatarData] is a
/// `data:image/...;base64,...` URL, otherwise [initials] on the brand
/// gradient.
class OraAvatar extends StatelessWidget {
  const OraAvatar({
    required this.initials,
    this.avatarData,
    this.size = 38,
    this.fontSize,
    super.key,
  });

  final String initials;
  final String? avatarData;
  final double size;
  final double? fontSize;

  static const _goldGradient = LinearGradient(
    colors: [OraColors.gold, OraColors.goldDeep],
  );

  @override
  Widget build(BuildContext context) {
    // adaptiveImageProvider caches decoded data-url bytes by URL string —
    // decoding per build would hand Image.memory a fresh Uint8List each
    // time, busting the image cache and flashing the avatar on rebuilds.
    final provider = adaptiveImageProvider(avatarData);
    return Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        gradient: _goldGradient,
      ),
      child: provider != null
          ? Image(
              image: provider,
              fit: BoxFit.cover,
              gaplessPlayback: true,
            )
          : Center(
              child: Text(
                initials,
                style: OraTypography.label(
                  OraColors.primaryForeground,
                ).copyWith(
                  fontWeight: FontWeight.w800,
                  fontSize: fontSize ?? size * 0.36,
                ),
              ),
            ),
    );
  }
}
