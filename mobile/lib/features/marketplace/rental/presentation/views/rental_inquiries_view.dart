import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_elevation.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';

/// STEP 6 — `marketplaceInquiries` thread list. role 'customer' shows the
/// guest's threads; 'vendor' shows threads on their own listings.
class RentalInquiriesView extends ConsumerWidget {
  const RentalInquiriesView({required this.role, super.key});

  final String role; // 'customer' | 'vendor'

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final threads = ref.watch(rentalInquiriesProvider(role));
    final isVendor = role == 'vendor';
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(title: const Text('Inquiries')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: threads.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (error, _) => Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    ref
                        .read(failureMapperProvider)
                        .fromException(error)
                        .userMessage,
                    textAlign: TextAlign.center,
                    style: OraTypography.body(OraColors.textSecondary),
                  ),
                  const SizedBox(height: OraSpacing.md),
                  OraButton(
                    label: 'Retry',
                    onPressed: () =>
                        ref.invalidate(rentalInquiriesProvider(role)),
                  ),
                ],
              ),
            ),
            data: (items) => RefreshIndicator(
              color: OraColors.gold,
              onRefresh: () async =>
                  ref.invalidate(rentalInquiriesProvider(role)),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.fromLTRB(
                  Responsive.horizontalPadding(context),
                  OraSpacing.md,
                  Responsive.horizontalPadding(context),
                  OraSpacing.xl,
                ),
                children: [
                  if (items.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: OraSpacing.xl,
                      ),
                      child: Column(
                        children: [
                          const Icon(
                            Icons.chat_bubble_outline_rounded,
                            size: 40,
                            color: OraColors.gold,
                          ),
                          const SizedBox(height: OraSpacing.sm),
                          Text(
                            'No inquiries yet',
                            style: OraTypography.bodyEmphasis(
                              OraColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: OraSpacing.xxs),
                          Text(
                            isVendor
                                ? 'Guest questions about your listings appear here.'
                                : 'Questions you send hosts appear here.',
                            textAlign: TextAlign.center,
                            style: OraTypography.caption(OraColors.textMuted),
                          ),
                        ],
                      ),
                    )
                  else
                    for (final thread in items) ...[
                      _ThreadCard(thread: thread, isVendor: isVendor),
                      const SizedBox(height: OraSpacing.sm),
                    ],
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: const OraModuleBottomBar(),
    );
  }
}

class _ThreadCard extends StatelessWidget {
  const _ThreadCard({required this.thread, required this.isVendor});

  final InquiryThread thread;
  final bool isVendor;

  @override
  Widget build(BuildContext context) {
    final t = thread;
    final lastByGuest = t.lastMessageBy == t.guestUid;
    return Material(
      color: OraColors.onPhoto,
      borderRadius: BorderRadius.circular(OraRadius.card),
      child: InkWell(
        borderRadius: BorderRadius.circular(OraRadius.card),
        onTap: () => context.push(AppRoutes.rentalInquiryPath(t.threadId)),
        child: Container(
          padding: const EdgeInsets.all(OraSpacing.sm),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(OraRadius.card),
            boxShadow: OraElevation.cardShadow,
          ),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: OraColors.surfaceElevated,
                child: Icon(
                  isVendor ? Icons.person_outline : Icons.home_outlined,
                  color: OraColors.primary,
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t.listingTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.bodyEmphasis(
                        OraColors.textPrimary,
                      ),
                    ),
                    Text(
                      '${isVendor ? t.guestName : 'Host'} · '
                      '${t.messageCount} '
                      '${t.messageCount == 1 ? 'message' : 'messages'} · '
                      '${lastByGuest ? (isVendor ? 'from guest' : 'you') : 'host'} last',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: OraTypography.caption(OraColors.textMuted),
                    ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                color: OraColors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
