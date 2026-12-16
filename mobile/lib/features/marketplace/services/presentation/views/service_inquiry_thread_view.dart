import 'dart:async';

import 'package:firebase_database/firebase_database.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_radius.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../core/utils/responsive.dart';
import '../../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../../../core/notifications/chat_inbox_watcher.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';
import 'service_review_sheet.dart';

/// One services inquiry thread — message bubbles, reply composer, and the
/// completion handshake. Both parties must confirm completion in-chat
/// before reviews unlock; the server is the source of truth, the client
/// never asserts completion itself.
class ServiceInquiryThreadView extends ConsumerStatefulWidget {
  const ServiceInquiryThreadView({required this.threadId, super.key});

  final String threadId;

  @override
  ConsumerState<ServiceInquiryThreadView> createState() =>
      _ServiceInquiryThreadViewState();
}

class _ServiceInquiryThreadViewState
    extends ConsumerState<ServiceInquiryThreadView> {
  final _controller = TextEditingController();
  StreamSubscription<DatabaseEvent>? _rtdbSub;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    // Suppress the inbox nudge while this thread is open.
    ChatInboxWatcher.openThreadId = widget.threadId;
    // RTDB live projection — the backend mirrors every service-inquiry
    // message to chatMessages/{threadId}; a new arrival invalidates the
    // REST provider so replies land sub-second with no polling.
    // limitToLast(1) keeps the initial attach to one event instead of
    // replaying the whole history.
    _rtdbSub = FirebaseDatabase.instance
        .ref('chatMessages/${widget.threadId}')
        .limitToLast(1)
        .onChildAdded
        .listen(
      (_) {
        if (mounted) {
          ref.invalidate(serviceInquiryProvider(widget.threadId));
        }
      },
      // Access grants land via GET thread — errors degrade to REST, not
      // an unhandled stream exception.
      onError: (Object e) {
        debugPrint('[SVC_CHAT] rtdb listener degraded: ${e.runtimeType}');
      },
    );
  }

  @override
  void dispose() {
    if (ChatInboxWatcher.openThreadId == widget.threadId) {
      ChatInboxWatcher.openThreadId = null;
    }
    _rtdbSub?.cancel();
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
          .read(serviceMutationsProvider)
          .reply(threadId: widget.threadId, body: body);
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

  Future<void> _confirmCompletion() async {
    if (_busy) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Confirm completion'),
        content: const Text(
          'Confirm this service job is complete? Both sides must confirm '
          'before reviews unlock.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(serviceMutationsProvider)
          .confirmCompletion(widget.threadId);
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

  Future<void> _openReviewSheet(ServiceInquiryThread thread) async {
    final submitted = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => ServiceReviewSheet(thread: thread),
    );
    if (submitted == true && mounted) {
      ref.invalidate(serviceInquiryProvider(widget.threadId));
      ref.invalidate(reviewableInteractionsProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = ref.watch(serviceInquiryProvider(widget.threadId));
    final myUid = ref.watch(sessionUserProfileProvider)?.uid ?? '';
    return Scaffold(
      backgroundColor: const Color(0xFFFBEFE4),
      appBar: AppBar(
        title: Text(
          data.valueOrNull?.thread.listingTitle ?? 'Conversation',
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
                            serviceInquiryProvider(widget.threadId),
                          ),
                        ),
                      ],
                    ),
                  ),
                  data: (result) {
                    final thread = result.thread;
                    final isCustomer = thread.guestUid == myUid;
                    final myConfirm = isCustomer
                        ? thread.customerConfirmedAt
                        : thread.providerConfirmedAt;
                    final otherConfirm = isCustomer
                        ? thread.providerConfirmedAt
                        : thread.customerConfirmedAt;
                    return RefreshIndicator(
                      color: OraColors.gold,
                      onRefresh: () async => ref.invalidate(
                        serviceInquiryProvider(widget.threadId),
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
                          _CompletionBanner(
                            thread: thread,
                            myConfirmed: myConfirm != null,
                            otherConfirmed: otherConfirm != null,
                            isCustomer: isCustomer,
                            busy: _busy,
                            onConfirm: _confirmCompletion,
                            onReview: () => _openReviewSheet(thread),
                          ),
                          const SizedBox(height: OraSpacing.sm),
                          for (final m in result.messages)
                            _Bubble(message: m, mine: m.senderUid == myUid),
                        ],
                      ),
                    );
                  },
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

class _CompletionBanner extends StatelessWidget {
  const _CompletionBanner({
    required this.thread,
    required this.myConfirmed,
    required this.otherConfirmed,
    required this.isCustomer,
    required this.busy,
    required this.onConfirm,
    required this.onReview,
  });

  final ServiceInquiryThread thread;
  final bool myConfirmed;
  final bool otherConfirmed;
  final bool isCustomer;
  final bool busy;
  final VoidCallback onConfirm;
  final VoidCallback onReview;

  @override
  Widget build(BuildContext context) {
    if (thread.completionVerified) {
      return Container(
        padding: const EdgeInsets.all(OraSpacing.sm),
        decoration: BoxDecoration(
          color: OraColors.successSurface,
          borderRadius: BorderRadius.circular(OraRadius.input),
          border: Border.all(color: OraColors.successBorder),
        ),
        child: Row(
          children: [
            const Icon(Icons.verified, color: OraColors.success, size: 20),
            const SizedBox(width: OraSpacing.xs),
            Expanded(
              child: Text(
                isCustomer
                    ? 'Job complete — you can now review this service.'
                    : 'Job complete and verified by both sides.',
                style: OraTypography.caption(OraColors.successForeground),
              ),
            ),
            if (isCustomer)
              TextButton(
                onPressed: onReview,
                child: const Text('Write review'),
              ),
          ],
        ),
      );
    }
    return Container(
      padding: const EdgeInsets.all(OraSpacing.sm),
      decoration: BoxDecoration(
        color: OraColors.surfaceElevated,
        borderRadius: BorderRadius.circular(OraRadius.input),
        border: Border.all(color: OraColors.border),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              myConfirmed
                  ? 'You confirmed completion — waiting for the other side.'
                  : otherConfirmed
                      ? 'The other side confirmed completion. Confirm when the job is done.'
                      : 'When the job is done, both sides confirm completion here to unlock reviews.',
              style: OraTypography.caption(OraColors.textSecondary),
            ),
          ),
          if (!myConfirmed)
            TextButton(
              onPressed: busy ? null : onConfirm,
              child: const Text('Confirm completion'),
            ),
        ],
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.mine});

  final ServiceInquiryMessage message;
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
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.78,
        ),
        decoration: BoxDecoration(
          color: mine ? OraColors.primary : OraColors.surface,
          borderRadius: BorderRadius.circular(OraRadius.input),
          border: mine ? null : Border.all(color: OraColors.border),
        ),
        child: Text(
          message.body,
          style: OraTypography.body(
            mine ? OraColors.primaryForeground : OraColors.textPrimary,
          ),
        ),
      ),
    );
  }
}
