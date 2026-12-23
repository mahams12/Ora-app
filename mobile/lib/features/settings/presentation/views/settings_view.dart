import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../app/di/providers.dart';
import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../../auth/presentation/view_models/session_user_profile.dart';

/// Passenger settings — only features that exist today: edit profile,
/// OS-level permission shortcuts, support pages, static legal/about,
/// and logout. Orange hero header + wave art match the approved mockup.
class SettingsView extends ConsumerStatefulWidget {
  const SettingsView({super.key});

  @override
  ConsumerState<SettingsView> createState() => _SettingsViewState();
}

class _SettingsViewState extends ConsumerState<SettingsView> {
  static final _privacyPolicyUrl = Uri.parse(
    'https://ora-vezeon.pages.dev/privacy-policy/',
  );
  static final _termsUrl = Uri.parse(
    'https://ora-vezeon.pages.dev/terms-of-service/',
  );

  /// Legal pages live on the hosted marketing site — open externally so the
  /// app always shows the current published copy.
  Future<void> _openLegal(Uri url) async {
    final opened = await launchUrl(url, mode: LaunchMode.externalApplication);
    if (!opened && mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Could not open the link.')));
    }
  }

  AuthorizationStatus _notifStatus = AuthorizationStatus.notDetermined;
  LocationPermission _locStatus = LocationPermission.unableToDetermine;

  @override
  void initState() {
    super.initState();
    _refreshPermissions();
  }

  Future<void> _refreshPermissions() async {
    final notif = await FirebaseMessaging.instance.getNotificationSettings();
    final loc = await Geolocator.checkPermission();
    if (!mounted) return;
    setState(() {
      _notifStatus = notif.authorizationStatus;
      _locStatus = loc;
    });
  }

  String get _notifLabel => switch (_notifStatus) {
    AuthorizationStatus.authorized || AuthorizationStatus.provisional => 'On',
    AuthorizationStatus.denied => 'Off',
    _ => 'Ask',
  };

  String get _locLabel => switch (_locStatus) {
    LocationPermission.always || LocationPermission.whileInUse => 'Allowed',
    LocationPermission.deniedForever => 'Blocked',
    LocationPermission.denied => 'Off',
    _ => 'Ask',
  };

  bool get _locOn =>
      _locStatus == LocationPermission.always ||
      _locStatus == LocationPermission.whileInUse;

  Future<void> _openSystemSettings() async {
    await Geolocator.openAppSettings();
    // Status may have changed — re-read on return.
    await _refreshPermissions();
  }

  Future<void> _confirmLogout() async {
    final ok = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            OraSpacing.lg,
            0,
            OraSpacing.lg,
            OraSpacing.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Log out of ORA?',
                style: OraTypography.title(OraColors.textPrimary),
              ),
              const SizedBox(height: OraSpacing.xs),
              Text(
                "You'll need your phone number + OTP to sign back in.",
                style: OraTypography.body(OraColors.textSecondary),
              ),
              const SizedBox(height: OraSpacing.lg),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: OraColors.danger,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: () => Navigator.of(sheet).pop(true),
                child: const Text('Log out'),
              ),
              TextButton(
                onPressed: () => Navigator.of(sheet).pop(false),
                child: const Text('Cancel'),
              ),
            ],
          ),
        ),
      ),
    );
    if (ok != true || !mounted) return;
    if (ref.read(sessionUserProfileProvider)?.role == 'passenger') {
      await ref.read(dispatchFcmServiceProvider).clearRegisteredToken();
    }
    await ref.read(homeViewModelProvider.notifier).logout();
  }

  @override
  Widget build(BuildContext context) {
    final profile = ref.watch(sessionUserProfileProvider);
    final name = (profile?.displayName?.trim().isNotEmpty ?? false)
        ? profile!.displayName!.trim()
        : 'ORA passenger';

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          _HeaderWithProfile(name: name, phone: profile?.phoneNumber),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: OraSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const _SectionLabel(Icons.person_outline_rounded, 'Account'),
                _Card(
                  children: [
                    _Row(
                      icon: Icons.person_outline_rounded,
                      title: 'Edit profile',
                      subtitle: 'Name & photo',
                      onTap: () => context.push(AppRoutes.profile),
                    ),
                  ],
                ),
                const _SectionLabel(Icons.shield_outlined, 'Permissions'),
                _Card(
                  children: [
                    _Row(
                      icon: Icons.notifications_outlined,
                      title: 'Notifications',
                      subtitle: 'Ride updates & chat alerts',
                      trailing: _StatusPill(
                        _notifLabel,
                        on: _notifStatus == AuthorizationStatus.authorized,
                      ),
                      onTap: _openSystemSettings,
                    ),
                    _Row(
                      icon: Icons.location_on_outlined,
                      title: 'Location',
                      subtitle: 'Pickup & nearby listings',
                      trailing: _StatusPill(_locLabel, on: _locOn),
                      onTap: _openSystemSettings,
                    ),
                  ],
                ),
                const _SectionLabel(Icons.support_agent_rounded, 'Support'),
                _Card(
                  children: [
                    _Row(
                      icon: Icons.menu_book_outlined,
                      title: 'Help Centre',
                      subtitle: 'Guides & quick answers',
                      onTap: () => context.push(AppRoutes.helpCentre),
                    ),
                    _Row(
                      icon: Icons.mail_outline_rounded,
                      title: 'Contact support',
                      subtitle: 'Email the ORA team',
                      onTap: () => context.push(AppRoutes.contactSupport),
                    ),
                    _Row(
                      icon: Icons.quiz_outlined,
                      title: 'FAQs',
                      subtitle: 'Rides, rental, services & account',
                      onTap: () => context.push(AppRoutes.faqs),
                    ),
                  ],
                ),
                const _SectionLabel(Icons.info_outline_rounded, 'About'),
                _Card(
                  children: [
                    _Row(
                      icon: Icons.privacy_tip_outlined,
                      title: 'Privacy policy',
                      subtitle: 'ora-vezeon.pages.dev',
                      onTap: () => _openLegal(_privacyPolicyUrl),
                    ),
                    _Row(
                      icon: Icons.description_outlined,
                      title: 'Terms of service',
                      subtitle: 'ora-vezeon.pages.dev',
                      onTap: () => _openLegal(_termsUrl),
                    ),
                    _Row(
                      icon: Icons.info_outline_rounded,
                      title: 'About ORA',
                      onTap: () => context.push(AppRoutes.about),
                    ),
                  ],
                ),
                const SizedBox(height: OraSpacing.lg),
                Material(
                  color: OraColors.surface,
                  elevation: 6,
                  shadowColor: const Color(0x40B33B36),
                  borderRadius: BorderRadius.circular(18),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(18),
                    onTap: _confirmLogout,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        vertical: OraSpacing.md,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: OraColors.danger, width: 1.4),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(
                            Icons.logout_rounded,
                            size: 18,
                            color: OraColors.danger,
                          ),
                          const SizedBox(width: OraSpacing.xs),
                          Text(
                            'Log out',
                            style: OraTypography.title(OraColors.danger),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: OraSpacing.xs),
              ],
            ),
          ),
          const _BottomArt(),
        ],
      ),
    );
  }
}

/// Orange gradient band + the profile card overlapping its bottom edge —
/// the signature header from the settings mockup.
class _HeaderWithProfile extends StatelessWidget {
  const _HeaderWithProfile({required this.name, required this.phone});

  final String name;
  final String? phone;

  static const _cardHeight = 100.0;
  static const _overlap = 36.0;

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.of(context).padding.top;
    final headerH = top + 128.0;
    return SizedBox(
      height: headerH + _cardHeight - _overlap,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            height: headerH,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFFD9630F),
                  OraColors.goldDeep,
                  OraColors.gold,
                  OraColors.gold400,
                ],
                stops: [0.0, 0.45, 0.8, 1.0],
              ),
            ),
          ),
          SizedBox(
            height: headerH,
            child: CustomPaint(painter: _HeaderWavesPainter()),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: OraSpacing.xs),
              child: Row(
                children: [
                  IconButton(
                    icon: const Icon(
                      Icons.arrow_back_rounded,
                      color: OraColors.onPhoto,
                    ),
                    onPressed: () => context.pop(),
                  ),
                  const SizedBox(width: OraSpacing.xs),
                  Text(
                    'Settings',
                    style: OraTypography.headline(OraColors.onPhoto),
                  ),
                ],
              ),
            ),
          ),
          Positioned(
            left: OraSpacing.md,
            right: OraSpacing.md,
            bottom: 0,
            height: _cardHeight,
            child: _ProfileCard(name: name, phone: phone),
          ),
        ],
      ),
    );
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard({required this.name, required this.phone});

  final String name;
  final String? phone;

  @override
  Widget build(BuildContext context) {
    final initials = name
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .take(2)
        .map((p) => p[0].toUpperCase())
        .join();
    return Container(
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFF0A12C), width: 1.2),
        boxShadow: const [
          BoxShadow(
            color: Color(0x33B33B36),
            blurRadius: 22,
            offset: Offset(0, 10),
          ),
          BoxShadow(
            color: Color(0x14B33B36),
            blurRadius: 5,
            offset: Offset(0, 2),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          const Positioned.fill(
            child: Image(
              image: AssetImage('assets/brand/settings_card_scene.png'),
              fit: BoxFit.cover,
              alignment: Alignment.centerRight,
            ),
          ),
          // Cream-to-clear veil over the left text zone — keeps the
          // name/phone/Verified pill on clean card background while the
          // waves + car + pin art stays on the right.
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [
                    OraColors.surfaceElevated,
                    Color(0xE6FBEAD8),
                    Color(0x00FBEAD8),
                  ],
                  stops: [0.0, 0.55, 0.88],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: OraSpacing.sm,
              vertical: OraSpacing.xs,
            ),
            child: Row(
              children: [
                OraAvatar(
                  initials: initials.isEmpty ? 'O' : initials,
                  size: 54,
                ),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        style: OraTypography.title(OraColors.textPrimary),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        phone ?? '',
                        style: OraTypography.caption(OraColors.textSecondary),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                // Reserve the right zone for the car + pin artwork so the
                // text never collides with it.
                const SizedBox(width: 112),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.icon, this.text);

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        OraSpacing.xs,
        OraSpacing.md,
        0,
        OraSpacing.xs,
      ),
      child: Row(
        children: [
          Icon(icon, size: 15, color: OraColors.goldSoft),
          const SizedBox(width: 6),
          Text(
            text.toUpperCase(),
            style: OraTypography.caption(
              OraColors.textMuted,
            ).copyWith(letterSpacing: 1.1, fontWeight: FontWeight.w800),
          ),
        ],
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: OraColors.surface,
        borderRadius: BorderRadius.circular(OraRadius.card),
        border: Border.all(color: OraColors.border),
        boxShadow: const [
          BoxShadow(
            color: Color(0x2EB33B36),
            blurRadius: 20,
            offset: Offset(0, 9),
          ),
          BoxShadow(
            color: Color(0x12B33B36),
            blurRadius: 4,
            offset: Offset(0, 2),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (var i = 0; i < children.length; i++) ...[
            if (i > 0)
              const Divider(
                height: 1,
                indent: 56,
                endIndent: 14,
                color: OraColors.border,
              ),
            children[i],
          ],
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: OraSpacing.sm,
          vertical: OraSpacing.sm,
        ),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: OraColors.surfaceElevated,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(icon, size: 18, color: OraColors.goldDeep),
            ),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                  ),
                  if (subtitle != null)
                    Text(
                      subtitle!,
                      style: OraTypography.caption(OraColors.textSecondary),
                    ),
                ],
              ),
            ),
            if (trailing != null) trailing!,
            const SizedBox(width: 4),
            const Icon(
              Icons.chevron_right_rounded,
              size: 20,
              color: OraColors.textMuted,
            ),
          ],
        ),
      ),
    );
  }
}

/// Pill-shaped status badge (On / Off / Ask …) — green when enabled.
class _StatusPill extends StatelessWidget {
  const _StatusPill(this.text, {required this.on});

  final String text;
  final bool on;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: on ? OraColors.successSurface : OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        text,
        style: OraTypography.caption(
          on ? OraColors.successForeground : OraColors.textSecondary,
        ).copyWith(fontWeight: FontWeight.w800),
      ),
    );
  }
}

/// Footer landscape art — last item in the scroll; bare transparent PNG,
/// no background at all, waves flush with the content end.
class _BottomArt extends StatelessWidget {
  const _BottomArt();

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      'assets/brand/settings_footer_art.png',
      width: double.infinity,
      fit: BoxFit.fitWidth,
      alignment: Alignment.bottomCenter,
    );
  }
}

/// Soft wave accents inside the orange header band.
class _HeaderWavesPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = OraColors.onPhoto.withValues(alpha: 0.10)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 22
      ..strokeCap = StrokeCap.round;
    final p1 = Path()
      ..moveTo(size.width * 0.55, size.height * 0.95)
      ..cubicTo(
        size.width * 0.7,
        size.height * 0.6,
        size.width * 0.85,
        size.height * 1.05,
        size.width * 1.05,
        size.height * 0.75,
      );
    canvas.drawPath(p1, paint);
    canvas.drawPath(
      p1,
      paint..color = OraColors.onPhoto.withValues(alpha: 0.06),
    );
    final p2 = Path()
      ..moveTo(-10, size.height * 1.05)
      ..cubicTo(
        size.width * 0.15,
        size.height * 0.7,
        size.width * 0.3,
        size.height * 1.1,
        size.width * 0.45,
        size.height * 0.9,
      );
    canvas.drawPath(p2, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Version + contact — package_info_plus keeps the version honest.
class AboutView extends StatelessWidget {
  const AboutView({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: OraColors.textPrimary,
        title: Text(
          'About ORA',
          style: OraTypography.title(OraColors.textPrimary),
        ),
      ),
      body: SafeArea(
        child: FutureBuilder<PackageInfo>(
          future: PackageInfo.fromPlatform(),
          builder: (context, snap) {
            final version = snap.hasData
                ? 'v${snap.data!.version} (build ${snap.data!.buildNumber})'
                : 'v—';
            return ListView(
              padding: const EdgeInsets.all(OraSpacing.lg),
              children: [
                const Center(
                  child: OraAvatar(initials: 'O', size: 72, fontSize: 28),
                ),
                const SizedBox(height: OraSpacing.sm),
                Center(
                  child: Text(
                    'ORA',
                    style: OraTypography.headline(OraColors.textPrimary),
                  ),
                ),
                Center(
                  child: Text(
                    'Ride · Cargo · Rental · Services',
                    style: OraTypography.caption(OraColors.textSecondary),
                  ),
                ),
                const SizedBox(height: OraSpacing.lg),
                Container(
                  padding: const EdgeInsets.all(OraSpacing.md),
                  decoration: BoxDecoration(
                    color: OraColors.surface,
                    borderRadius: BorderRadius.circular(OraRadius.card),
                    border: Border.all(color: OraColors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _line('Version', version),
                      _line('Contact', 'support@vezeon.live'),
                      _line('Copyright', '© 2026 ORA. All rights reserved.'),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _line(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 90,
            child: Text(
              label,
              style: OraTypography.label(OraColors.textSecondary),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: OraTypography.body(OraColors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}
