import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_elevation.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';

/// STEP 6 — one `marketplaceInquiries` thread: message bubbles + reply
/// composer. Both parties (guest + owning vendor) land here.
class RentalInquiryThreadView extends ConsumerStatefulWidget {
  const RentalInquiryThreadView({required this.threadId, super.key});

  final String threadId;

  @override
  ConsumerState<RentalInquiryThreadView> createState() =>
      _RentalInquiryThreadViewState();
}

class _RentalInquiryThreadViewState
    extends ConsumerState<RentalInquiryThreadView> {
  final _controller = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final body = _controller.text.trim();
    if (body.isEmpty || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(rentalBookingMutationsProvider)
          .replyInquiry(threadId: widget.threadId, body: body);
      _controller.clear();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = ref
            .read(failureMapperProvider)
            .fromException(error)
            .userMessage;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = ref.watch(rentalInquiryProvider(widget.threadId));
    final myUid = ref.watch(sessionUserProfileProvider)?.uid ?? '';
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(
        title: Text(
          data.value?.thread.listingTitle ?? 'Inquiry',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            children: [
              Expanded(
                child: data.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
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
                          onPressed: () => ref.invalidate(
                            rentalInquiryProvider(widget.threadId),
                          ),
                        ),
                      ],
                    ),
                  ),
                  data: (result) => RefreshIndicator(
                    color: OraColors.gold,
                    onRefresh: () async => ref.invalidate(
                      rentalInquiryProvider(widget.threadId),
                    ),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: EdgeInsets.fromLTRB(
                        Responsive.horizontalPadding(context),
                        OraSpacing.md,
                        Responsive.horizontalPadding(context),
                        OraSpacing.md,
                      ),
                      children: [
                        for (final m in result.messages)
                          _Bubble(message: m, mine: m.senderUid == myUid),
                      ],
                    ),
                  ),
                ),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: OraSpacing.md,
                  ),
                  child: Text(
                    _error!,
                    style: OraTypography.caption(OraColors.danger),
                  ),
                ),
              SafeArea(
                top: false,
                child: Padding(
                  padding: EdgeInsets.only(
                    left: OraSpacing.md,
                    right: OraSpacing.md,
                    top: OraSpacing.xs,
                    bottom: MediaQuery.of(context).viewInsets.bottom +
                        OraSpacing.xs,
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _controller,
                          maxLines: 3,
                          minLines: 1,
                          textCapitalization: TextCapitalization.sentences,
                          decoration: const InputDecoration(
                            hintText: 'Write a reply…',
                          ),
                          onSubmitted: (_) => _send(),
                        ),
                      ),
                      const SizedBox(width: OraSpacing.xs),
                      IconButton(
                        onPressed: _busy ? null : _send,
                        icon: _busy
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child:
                                    CircularProgressIndicator(strokeWidth: 2),
                              )
                            : const Icon(
                                Icons.send_rounded,
                                color: OraColors.primary,
                              ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.mine});

  final InquiryMessage message;
  final bool mine;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: OraSpacing.xs),
        padding: const EdgeInsets.symmetric(
          horizontal: OraSpacing.sm,
          vertical: OraSpacing.xs,
        ),
        constraints: const BoxConstraints(maxWidth: 300),
        decoration: BoxDecoration(
          color: mine ? OraColors.primary : OraColors.onPhoto,
          borderRadius: BorderRadius.circular(OraRadius.card),
          boxShadow: mine ? null : OraElevation.cardShadow,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              message.body,
              style: OraTypography.body(
                mine ? Colors.white : OraColors.textPrimary,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              _fmt(message.sentAt),
              style: OraTypography.caption(
                mine ? Colors.white70 : OraColors.textMuted,
              ).copyWith(fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }

  String _fmt(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/'
      '${d.month.toString().padLeft(2, '0')} '
      '${d.hour.toString().padLeft(2, '0')}:'
      '${d.minute.toString().padLeft(2, '0')}';
}
