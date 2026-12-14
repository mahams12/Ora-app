import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/router/routes.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../data/services_providers.dart';
import '../../../shared/widgets/marketplace_empty_state.dart';
import 'package:go_router/go_router.dart';

/// Services inquiry inbox — thread list for role 'customer' or 'vendor'.
/// Tapping a thread opens the shared chat view with the completion
/// handshake and verified-review flow.
class ServiceInquiriesView extends ConsumerWidget {
  const ServiceInquiriesView({required this.role, super.key});

  final String role;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final threads = ref.watch(serviceInquiriesProvider(role));
    final myUid = ref.watch(sessionUserProfileProvider)?.uid ?? '';
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(
        title: Text(role == 'vendor' ? 'Customer inquiries' : 'My inquiries'),
      ),
      body: RefreshIndicator(
        color: OraColors.gold,
        onRefresh: () async =>
            ref.invalidate(serviceInquiriesProvider(role)),
        child: threads.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (_, __) => ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              const SizedBox(height: 120),
              const MarketplaceEmptyState(
                title: 'Could not load conversations',
                message: 'Pull down to try again.',
              ),
            ],
          ),
          data: (items) => items.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    const SizedBox(height: 120),
                    MarketplaceEmptyState(
                      title: role == 'vendor'
                          ? 'No customer inquiries yet'
                          : 'No conversations yet',
                      message: role == 'vendor'
                          ? 'When customers message you about a service, the '
                                'conversation appears here.'
                          : 'Start a conversation from any service listing.',
                      icon: Icons.chat_bubble_outline_rounded,
                    ),
                  ],
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(OraSpacing.md),
                  itemCount: items.length,
                  itemBuilder: (context, index) {
                    final thread = items[index];
                    final waitingOnMe =
                        thread.lastMessageBy != null &&
                        thread.lastMessageBy != myUid;
                    return Card(
                      margin: const EdgeInsets.only(bottom: OraSpacing.sm),
                      color: OraColors.surface,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(OraRadius.card),
                        side: const BorderSide(color: OraColors.border),
                      ),
                      child: ListTile(
                        title: Text(
                          thread.listingTitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: OraTypography.bodyEmphasis(
                            OraColors.textPrimary,
                          ),
                        ),
                        subtitle: Text(
                          [
                            if (role == 'vendor') thread.guestName,
                            '${thread.messageCount} messages',
                            if (thread.completionVerified)
                              '✓ completion verified'
                            else if (waitingOnMe)
                              'reply needed',
                          ].join(' · '),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: OraTypography.caption(
                            waitingOnMe && !thread.completionVerified
                                ? OraColors.primary
                                : OraColors.textSecondary,
                          ),
                        ),
                        trailing: const Icon(
                          Icons.chevron_right,
                          color: OraColors.textSecondary,
                        ),
                        onTap: () => unawaited(
                          context.push(
                            AppRoutes.serviceInquiryPath(thread.threadId),
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
      ),
    );
  }
}
