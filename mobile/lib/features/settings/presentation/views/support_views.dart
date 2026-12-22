import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../app/router/routes.dart';
import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';

/// Passenger support surface — Help Centre hub, email contact, problem
/// report form (mailto until a backend endpoint exists) and static FAQs.
/// The support mailbox is a placeholder until production DNS is live.
const kSupportEmail = 'support@vezeon.live';

class _SupportScaffold extends StatelessWidget {
  const _SupportScaffold({required this.title, required this.body});

  final String title;
  final Widget body;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: OraColors.textPrimary,
        title: Text(title, style: OraTypography.title(OraColors.textPrimary)),
      ),
      body: SafeArea(child: body),
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({
    required this.icon,
    required this.title,
    this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: OraColors.surface,
      borderRadius: BorderRadius.circular(OraRadius.card),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.card),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(OraSpacing.sm),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(OraRadius.card),
            border: Border.all(color: OraColors.border),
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
                      style: OraTypography.bodyEmphasis(
                        OraColors.textPrimary,
                      ),
                    ),
                    if (subtitle != null)
                      Text(
                        subtitle!,
                        style: OraTypography.caption(
                          OraColors.textSecondary,
                        ),
                      ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                size: 20,
                color: OraColors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Support hub — routes to FAQs, contact and the report form.
class HelpCentreView extends StatelessWidget {
  const HelpCentreView({super.key});

  @override
  Widget build(BuildContext context) {
    return _SupportScaffold(
      title: 'Help Centre',
      body: ListView(
        padding: const EdgeInsets.all(OraSpacing.md),
        children: [
          Text(
            'How can we help?',
            style: OraTypography.headline(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Text(
            'Browse answers or reach the ORA team.',
            style: OraTypography.body(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.md),
          _Tile(
            icon: Icons.quiz_outlined,
            title: 'FAQs',
            subtitle: 'Rides, rental, services & account answers',
            onTap: () => context.push(AppRoutes.faqs),
          ),
          const SizedBox(height: OraSpacing.sm),
          _Tile(
            icon: Icons.mail_outline_rounded,
            title: 'Contact support',
            subtitle: 'Email the ORA team',
            onTap: () => context.push(AppRoutes.contactSupport),
          ),
          const SizedBox(height: OraSpacing.sm),
          _Tile(
            icon: Icons.flag_outlined,
            title: 'Report a problem',
            subtitle: 'Something broken or unsafe? Tell us',
            onTap: () => context.push(AppRoutes.reportProblem),
          ),
          const SizedBox(height: OraSpacing.lg),
          Container(
            padding: const EdgeInsets.all(OraSpacing.md),
            decoration: BoxDecoration(
              color: OraColors.surfaceElevated,
              borderRadius: BorderRadius.circular(OraRadius.card),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.emergency_outlined,
                  size: 18,
                  color: OraColors.danger,
                ),
                const SizedBox(width: OraSpacing.sm),
                Expanded(
                  child: Text(
                    'Emergency on a ride? Call 15 (Police) or 1122 (Rescue) first, then report it here.',
                    style: OraTypography.caption(OraColors.textSecondary),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Opens the user's mail app addressed to support.
class ContactSupportView extends StatelessWidget {
  const ContactSupportView({super.key});

  Future<void> _email(BuildContext context) async {
    final uri = Uri(
      scheme: 'mailto',
      path: kSupportEmail,
      queryParameters: {'subject': 'ORA support request'},
    );
    final opened = await launchUrl(uri);
    if (!opened && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No mail app found — write to $kSupportEmail'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SupportScaffold(
      title: 'Contact support',
      body: ListView(
        padding: const EdgeInsets.all(OraSpacing.md),
        children: [
          Container(
            padding: const EdgeInsets.all(OraSpacing.md),
            decoration: BoxDecoration(
              color: OraColors.surface,
              borderRadius: BorderRadius.circular(OraRadius.card),
              border: Border.all(color: OraColors.border),
            ),
            child: Column(
              children: [
                Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: OraColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: const Icon(
                    Icons.mail_outline_rounded,
                    color: OraColors.goldDeep,
                  ),
                ),
                const SizedBox(height: OraSpacing.sm),
                Text(
                  'Email us',
                  style: OraTypography.title(OraColors.textPrimary),
                ),
                const SizedBox(height: OraSpacing.xs),
                Text(
                  kSupportEmail,
                  style: OraTypography.bodyEmphasis(OraColors.goldDeep),
                ),
                const SizedBox(height: OraSpacing.xs),
                Text(
                  'We usually reply within one working day. '
                  'Include your registered phone number.',
                  textAlign: TextAlign.center,
                  style: OraTypography.caption(OraColors.textSecondary),
                ),
                const SizedBox(height: OraSpacing.md),
                FilledButton.icon(
                  onPressed: () => _email(context),
                  icon: const Icon(Icons.send_rounded, size: 18),
                  label: const Text('Write an email'),
                ),
              ],
            ),
          ),
          const SizedBox(height: OraSpacing.sm),
          _Tile(
            icon: Icons.quiz_outlined,
            title: 'Check FAQs first',
            subtitle: 'Most questions are answered instantly',
            onTap: () => context.push(AppRoutes.faqs),
          ),
        ],
      ),
    );
  }
}

/// Problem report — composes a structured email to support (no backend yet).
class ReportProblemView extends StatefulWidget {
  const ReportProblemView({super.key});

  @override
  State<ReportProblemView> createState() => _ReportProblemViewState();
}

class _ReportProblemViewState extends State<ReportProblemView> {
  static const _topics = [
    'Ride issue',
    'Rental issue',
    'Service issue',
    'Payment / wallet',
    'Account & login',
    'Safety concern',
    'Other',
  ];

  String _topic = _topics.first;
  final _details = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _sending = true);
    final uri = Uri(
      scheme: 'mailto',
      path: kSupportEmail,
      queryParameters: {
        'subject': 'Problem report — $_topic',
        'body': 'Topic: $_topic\n\n${_details.text.trim()}\n\n'
            '— Sent from the ORA app',
      },
    );
    final opened = await launchUrl(uri);
    if (!mounted) return;
    setState(() => _sending = false);
    if (!opened) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No mail app found — write to $kSupportEmail'),
        ),
      );
    } else {
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SupportScaffold(
      title: 'Report a problem',
      body: ListView(
        padding: const EdgeInsets.all(OraSpacing.md),
        children: [
          Text(
            'What is this about?',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.sm),
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final t in _topics)
                ChoiceChip(
                  label: Text(t),
                  selected: _topic == t,
                  onSelected: (_) => setState(() => _topic = t),
                ),
            ],
          ),
          const SizedBox(height: OraSpacing.md),
          Text(
            'Tell us what happened',
            style: OraTypography.bodyEmphasis(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.sm),
          TextField(
            controller: _details,
            maxLines: 6,
            decoration: InputDecoration(
              hintText: 'Describe the problem — include booking/listing '
                  'details if you have them…',
              filled: true,
              fillColor: OraColors.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(OraRadius.card),
                borderSide: const BorderSide(color: OraColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(OraRadius.card),
                borderSide: const BorderSide(color: OraColors.border),
              ),
            ),
          ),
          const SizedBox(height: OraSpacing.lg),
          FilledButton.icon(
            onPressed: _sending ? null : _send,
            icon: const Icon(Icons.flag_outlined, size: 18),
            label: const Text('Send report'),
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
          const SizedBox(height: OraSpacing.xs),
          Center(
            child: Text(
              'Opens your mail app addressed to $kSupportEmail',
              style: OraTypography.caption(OraColors.textMuted),
            ),
          ),
        ],
      ),
    );
  }
}

/// Static FAQs — expandable tiles grouped by module.
class FaqsView extends StatelessWidget {
  const FaqsView({super.key});

  static const _faqs = <({String group, String q, String a})>[
    (
      group: 'Account',
      q: 'How do I sign in?',
      a: 'ORA uses phone-number login only. Enter your number, verify the '
          'OTP code sent by SMS, and you are in — no password to remember.',
    ),
    (
      group: 'Account',
      q: 'How do I change my name or photo?',
      a: 'Open the drawer → Settings → Edit profile. Your verified phone '
          'number cannot be changed.',
    ),
    (
      group: 'Rides',
      q: 'How do I book a ride?',
      a: 'From Rides, set your pickup and drop-off, choose a vehicle type '
          'and send the request. Nearby drivers send offers — accept one '
          'to confirm.',
    ),
    (
      group: 'Rides',
      q: 'How do I pay for rides?',
      a: 'Pay the driver directly in cash at the end of the trip. The fare '
          'is the offer amount you accepted.',
    ),
    (
      group: 'Rides',
      q: 'Where can I see my past rides?',
      a: 'Open the drawer → My rides for your full history, or rate a '
          'completed ride from its detail page.',
    ),
    (
      group: 'Rental',
      q: 'How do I contact a property host?',
      a: 'Open the listing → Contact or Chat. Your inquiry thread is '
          'created automatically and the host replies inside the app.',
    ),
    (
      group: 'Services',
      q: 'How do I book a service provider?',
      a: 'Find a listing under Services, open it and tap Chat. Discuss the '
          'job and agree on a visit — the provider\'s phone number is '
          'shared once a conversation starts.',
    ),
    (
      group: 'Saved',
      q: 'What does the heart do?',
      a: 'Tap the heart on any rental or service listing to save it. Find '
          'everything you saved under drawer → Saved.',
    ),
    (
      group: 'Logistics',
      q: 'Can I send goods or parcels?',
      a: 'Yes — use the Logistics tab to book cargo transport. Approved '
          'partners quote and handle the delivery.',
    ),
    (
      group: 'Safety',
      q: 'Is my number visible to drivers and vendors?',
      a: 'Your number is only shared with a provider after a conversation '
          'or booking starts — never publicly on a listing.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final groups = <String, List<({String q, String a})>>{};
    for (final f in _faqs) {
      groups.putIfAbsent(f.group, () => []).add((q: f.q, a: f.a));
    }
    return _SupportScaffold(
      title: 'FAQs',
      body: ListView(
        padding: const EdgeInsets.all(OraSpacing.md),
        children: [
          for (final entry in groups.entries) ...[
            Padding(
              padding: const EdgeInsets.only(
                top: OraSpacing.sm,
                bottom: OraSpacing.xs,
              ),
              child: Text(
                entry.key.toUpperCase(),
                style: OraTypography.caption(OraColors.textMuted).copyWith(
                  letterSpacing: 1.1,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            Container(
              decoration: BoxDecoration(
                color: OraColors.surface,
                borderRadius: BorderRadius.circular(OraRadius.card),
                border: Border.all(color: OraColors.border),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  for (var i = 0; i < entry.value.length; i++) ...[
                    if (i > 0)
                      const Divider(
                        height: 1,
                        indent: 14,
                        endIndent: 14,
                        color: OraColors.border,
                      ),
                    ExpansionTile(
                      tilePadding: const EdgeInsets.symmetric(
                        horizontal: OraSpacing.md,
                      ),
                      title: Text(
                        entry.value[i].q,
                        style: OraTypography.bodyEmphasis(
                          OraColors.textPrimary,
                        ),
                      ),
                      iconColor: OraColors.goldDeep,
                      collapsedIconColor: OraColors.textMuted,
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(
                            OraSpacing.md,
                            0,
                            OraSpacing.md,
                            OraSpacing.md,
                          ),
                          child: Text(
                            entry.value[i].a,
                            style: OraTypography.body(
                              OraColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
          const SizedBox(height: OraSpacing.lg),
          _Tile(
            icon: Icons.mail_outline_rounded,
            title: 'Still stuck?',
            subtitle: 'Contact support — $kSupportEmail',
            onTap: () => context.push(AppRoutes.contactSupport),
          ),
        ],
      ),
    );
  }
}
