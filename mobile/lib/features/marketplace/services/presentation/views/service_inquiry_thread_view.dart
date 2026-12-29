import 'dart:async';

import 'package:firebase_database/firebase_database.dart';
import 'package:flutter/material.dart';
import 'package:flutter_chat_core/flutter_chat_core.dart' as core;
import 'package:flutter_chat_ui/flutter_chat_ui.dart' as chat_ui;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../auth/presentation/view_models/session_user_profile.dart';
import '../../../../../core/notifications/chat_inbox_watcher.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';

/// One services inquiry thread — rendered with the same flyer_chat_ui module
/// as the rental chat (identical bubbles, composer and keyboard handling).
class ServiceInquiryThreadView extends ConsumerStatefulWidget {
  const ServiceInquiryThreadView({
    this.threadId,
    this.listingId,
    this.listingTitle,
    this.otherPartyName,
    super.key,
  }) : assert(
          threadId != null || listingId != null,
          'threadId or listingId is required',
        );

  final String? threadId;

  /// Opened straight from a listing detail (same contract as the rental
  /// chat): the existing (guest, listing) thread is reused when one exists,
  /// otherwise the thread is created by the first sent message.
  final String? listingId;
  final String? listingTitle;
  final String? otherPartyName;

  @override
  ConsumerState<ServiceInquiryThreadView> createState() =>
      _ServiceInquiryThreadViewState();
}

class _ServiceInquiryThreadViewState
    extends ConsumerState<ServiceInquiryThreadView> {
  final _chatController = core.InMemoryChatController();
  final Set<String> _seenIds = {};
  final List<String> _pendingEcho = [];
  StreamSubscription<DatabaseEvent>? _rtdbSub;
  String? _threadId;
  bool _busy = false;
  bool _resolving = false;
  String? _error;

  String get _myUid =>
      ref.read(sessionUserProfileProvider)?.uid ?? '';

  @override
  void initState() {
    super.initState();
    _threadId = widget.threadId;
    // Suppress the inbox nudge while this thread is open.
    ChatInboxWatcher.openThreadId = _threadId;
    if (_threadId != null) {
      _watchRtdb();
    } else {
      Future.microtask(_resolveThread);
    }
  }

  @override
  void dispose() {
    if (ChatInboxWatcher.openThreadId == _threadId) {
      ChatInboxWatcher.openThreadId = null;
    }
    _rtdbSub?.cancel();
    _chatController.dispose();
    super.dispose();
  }

  /// Listing-open path — reuse the existing (guest, listing) thread when one
  /// exists, otherwise leave the canvas empty until the first message.
  Future<void> _resolveThread() async {
    setState(() => _resolving = true);
    try {
      final threads =
          await ref.read(serviceInquiriesProvider('customer').future);
      String? found;
      for (final t in threads) {
        if (t.listingId == widget.listingId) {
          found = t.threadId;
          break;
        }
      }
      if (!mounted) return;
      setState(() {
        _threadId = found;
        _resolving = false;
      });
      if (found != null) {
        ChatInboxWatcher.openThreadId = found;
        _watchRtdb();
      }
    } catch (_) {
      if (mounted) setState(() => _resolving = false);
    }
  }

  /// RTDB live projection — the backend mirrors every service-inquiry message
  /// to `chatMessages/{threadId}`; a new arrival invalidates the REST provider
  /// so replies land sub-second with no polling.
  void _watchRtdb() {
    final threadId = _threadId;
    if (threadId == null) return;
    _rtdbSub?.cancel();
    _rtdbSub = FirebaseDatabase.instance
        .ref('chatMessages/$threadId')
        .limitToLast(1)
        .onChildAdded
        .listen(
      (_) {
        if (mounted) {
          ref.invalidate(serviceInquiryProvider(threadId));
        }
      },
      // Access grants land via GET thread — errors degrade to REST, not
      // an unhandled stream exception.
      onError: (Object e) {
        debugPrint('[SVC_CHAT] rtdb listener degraded: ${e.runtimeType}');
      },
    );
  }

  /// Fold REST messages into the chat controller. New own-messages replace
  /// the optimistic echo so status/id stay canonical.
  Future<void> _syncMessages(List<ServiceInquiryMessage> messages) async {
    for (final m in messages) {
      if (_seenIds.contains(m.messageId)) continue;
      _seenIds.add(m.messageId);
      final createdAt =
          DateTime.tryParse(m.sentAt)?.toUtc() ?? DateTime.now().toUtc();
      if (m.senderUid == _myUid && _pendingEcho.isNotEmpty) {
        final echoId = _pendingEcho.removeAt(0);
        await _chatController.updateMessage(
          core.TextMessage(
            id: echoId,
            authorId: _myUid,
            createdAt: createdAt,
            text: '',
          ),
          core.TextMessage(
            id: m.messageId,
            authorId: m.senderUid,
            createdAt: createdAt,
            text: m.body,
          ),
        );
        continue;
      }
      await _chatController.insertMessage(
        core.TextMessage(
          id: m.messageId,
          authorId: m.senderUid,
          createdAt: createdAt,
          text: m.body,
        ),
        animated: false,
      );
    }
  }

  Future<void> _send(String text) async {
    final body = text.trim();
    if (body.isEmpty || _busy) return;
    // Optimistic echo — the REST sync swaps it in by id on arrival.
    final localId = 'local-${const Uuid().v4()}';
    _pendingEcho.add(localId);
    await _chatController.insertMessage(
      core.TextMessage(
        id: localId,
        authorId: _myUid,
        createdAt: DateTime.now().toUtc(),
        text: body,
      ),
    );
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final threadId = _threadId;
      if (threadId == null) {
        // Fresh canvas from a listing — the first message creates the thread.
        final thread = await ref.read(serviceMutationsProvider).sendInquiry(
          listingId: widget.listingId!,
          body: body,
        );
        if (mounted) {
          setState(() => _threadId = thread.threadId);
          ChatInboxWatcher.openThreadId = thread.threadId;
          _watchRtdb();
        }
      } else {
        await ref
            .read(serviceMutationsProvider)
            .reply(threadId: threadId, body: body);
      }
    } catch (error) {
      if (!mounted) return;
      _pendingEcho.remove(localId);
      // Honest failure: mark the optimistic message as failed rather than
      // pretending it sent.
      await _chatController.updateMessage(
        core.TextMessage(
          id: localId,
          authorId: _myUid,
          createdAt: DateTime.now().toUtc(),
          text: '',
        ),
        core.TextMessage(
          id: localId,
          authorId: _myUid,
          createdAt: DateTime.now().toUtc(),
          text: body,
          failedAt: DateTime.now().toUtc(),
        ),
      );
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
    final threadId = _threadId;
    AsyncValue<
            ({
              ServiceInquiryThread thread,
              List<ServiceInquiryMessage> messages,
            })>?
        data;
    if (threadId != null) {
      // New REST pages (initial load + RTDB-triggered invalidations) feed
      // the controller — unseen ids only.
      ref.listen(serviceInquiryProvider(threadId), (_, next) {
        next.whenData((result) => _syncMessages(result.messages));
      });
      data = ref.watch(serviceInquiryProvider(threadId));
    }
    final thread = data?.valueOrNull?.thread;
    final isCustomer = thread == null || thread.guestUid == _myUid;
    final otherPartyName = thread == null
        ? (widget.otherPartyName ?? 'Service provider')
        : (isCustomer
              ? (thread.vendorDisplayName ?? 'Service provider')
              : thread.guestName);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: OraColors.primary,
        foregroundColor: Colors.white,
        title: Row(
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: Colors.white,
              child: Text(
                otherPartyName.trim().isEmpty
                    ? 'O'
                    : otherPartyName.trim().characters.first.toUpperCase(),
                style: const TextStyle(
                  color: OraColors.primary,
                  fontWeight: FontWeight.w700,
                  fontSize: 16,
                ),
              ),
            ),
            const SizedBox(width: OraSpacing.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    otherPartyName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    thread?.listingTitle ??
                        widget.listingTitle ??
                        'Conversation',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: Colors.white70),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      body: threadId == null
          ? (_resolving
              ? const Center(child: CircularProgressIndicator())
              : _chatColumn(otherPartyName: otherPartyName))
          : data!.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(OraSpacing.lg),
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
                      ref.invalidate(serviceInquiryProvider(threadId)),
                ),
              ],
            ),
          ),
        ),
        data: (result) => _chatColumn(
          otherPartyName: otherPartyName,
        ),
      ),
    );
  }

  Widget _chatColumn({required String otherPartyName}) {
    return Column(
      children: [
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
        Expanded(
          child: chat_ui.Chat(
                  chatController: _chatController,
                  currentUserId: _myUid,
                  builders: core.Builders(
                    // Cap bubble width at 78% of the screen — same as rental.
                    textMessageBuilder: (context, message, index,
                        {isSentByMe = false, groupStatus}) {
                      return chat_ui.SimpleTextMessage(
                        message: message,
                        index: index,
                        constraints: BoxConstraints(
                          maxWidth:
                              MediaQuery.of(context).size.width * 0.78,
                        ),
                      );
                    },
                  ),
                  theme: core.ChatTheme(
                    colors: const core.ChatColors(
                      primary: OraColors.primary,
                      onPrimary: Colors.white,
                      surface: Colors.white,
                      onSurface: OraColors.textPrimary,
                      surfaceContainer: OraColors.surfaceElevated,
                      surfaceContainerLow: Color(0xFFFDF3E8),
                      surfaceContainerHigh: OraColors.primaryMuted,
                    ),
                    typography: core.ChatTypography.standard(),
                    shape: const BorderRadius.all(Radius.circular(14)),
                  ),
                  onMessageSend: _send,
                  resolveUser: (core.UserID id) async {
                    if (id == _myUid) {
                      return core.User(id: id, name: 'You');
                    }
                    return core.User(
                      id: id,
                      name: otherPartyName,
                    );
                  },
                ),
        ),
      ],
    );
  }
}
