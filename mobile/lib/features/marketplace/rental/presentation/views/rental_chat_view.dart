import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart' show FirebaseAuth;
import 'package:firebase_database/firebase_database.dart';
import 'package:flutter/material.dart';
import 'package:flutter_chat_core/flutter_chat_core.dart' as core;
import 'package:flutter_chat_ui/flutter_chat_ui.dart' as chat_ui;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../../../app/di/providers.dart';
import '../../../../../core/notifications/chat_inbox_watcher.dart';
import '../../../data/marketplace_models.dart';
import '../../../data/marketplace_providers.dart';

/// OLX-style listing chat, rendered with the flyer_chat_ui module and backed
/// by the existing `marketplaceInquiries` API — one thread per
/// (guest, listing), participant-checked server-side.
///
/// Two entry modes:
///  - [listingId]: customer opening chat from the property detail. The
///    existing thread is reused when present; the first message creates it.
///  - [threadId]: either participant continuing an existing thread (inbox).
class RentalChatView extends ConsumerStatefulWidget {
  const RentalChatView({
    super.key,
    this.threadId,
    this.listingId,
    this.title = 'Chat',
    this.otherPartyName,
  }) : assert(
          threadId != null || listingId != null,
          'threadId or listingId is required',
        );

  final String? threadId;
  final String? listingId;
  final String title;

  /// Display name of the other party (host for customers, guest for vendors).
  final String? otherPartyName;

  @override
  ConsumerState<RentalChatView> createState() => _RentalChatViewState();
}

class _RentalChatViewState extends ConsumerState<RentalChatView> {
  final _chatController = core.InMemoryChatController();
  final Set<String> _seenIds = {};
  StreamSubscription<DatabaseEvent>? _rtdbSub;
  String? _threadId;
  String? _error;
  bool _loading = true;
  bool _sending = false;

  String get _myUid => FirebaseAuth.instance.currentUser?.uid ?? '';

  @override
  void initState() {
    super.initState();
    _threadId = widget.threadId;
    ChatInboxWatcher.openThreadId = _threadId;
    Future.microtask(_load);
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

  /// RTDB live projection — the backend mirrors every inquiry message to
  /// `chatMessages/{threadId}` so replies land sub-second with no polling.
  /// REST remains the initial fill; this stream supplies everything after.
  void _watchRtdb(String threadId) {
    _rtdbSub?.cancel();
    _rtdbSub = FirebaseDatabase.instance
        .ref('chatMessages/$threadId')
        .onChildAdded
        .listen(
      (event) async {
      final v = event.snapshot.value;
      if (v is! Map || !mounted) return;
      final id = event.snapshot.key;
      if (id == null || _seenIds.contains(id)) return;
      final senderUid = v['senderUid'];
      final body = v['body'];
      final sentAt = v['sentAt'];
      if (senderUid is! String || body is! String) return;
      _seenIds.add(id);
      // Own sends already echo via the optimistic insert — replace it with
      // the server copy so status/id stay canonical.
      if (senderUid == _myUid && _pendingEcho.isNotEmpty) {
        final echoId = _pendingEcho.removeAt(0);
        await _chatController.updateMessage(
          core.TextMessage(
            id: echoId,
            authorId: _myUid,
            createdAt: DateTime.now().toUtc(),
            text: '',
          ),
          core.TextMessage(
            id: id,
            authorId: senderUid,
            createdAt:
                sentAt is String ? DateTime.parse(sentAt) : DateTime.now().toUtc(),
            text: body,
          ),
        );
        return;
      }
      await _chatController.insertMessage(
        core.TextMessage(
          id: id,
          authorId: senderUid,
          createdAt:
              sentAt is String ? DateTime.parse(sentAt) : DateTime.now().toUtc(),
          text: body,
        ),
      );
    },
      // Access grants land via GET thread — a listener attaching before the
      // grant (or any transient RTDB error) must degrade to REST, not crash.
      onError: (Object e) {
        debugPrint('[RENTAL_CHAT] rtdb listener degraded: ${e.runtimeType}');
      },
    );
  }

  final List<String> _pendingEcho = [];

  Future<void> _load() async {
    try {
      final api = ref.read(marketplaceApiProvider);
      final client = ref.read(apiClientProvider);
      var threadId = _threadId;
      if (threadId == null) {
        // Customer from a listing: reuse the existing (guest, listing)
        // thread when one exists, otherwise start with an empty canvas —
        // the thread is created by the first message.
        final threads = await api.inquiries(
          role: 'customer',
          context: client.newContext(),
        );
        for (final t in threads) {
          if (t.listingId == widget.listingId) {
            threadId = t.threadId;
            break;
          }
        }
      }
      if (!mounted) return;
      if (threadId != null) {
        final detail = await api.inquiry(
          threadId: threadId,
          context: client.newContext(),
        );
        if (!mounted) return;
        for (final m in detail.messages) {
          _seenIds.add(m.messageId);
          await _chatController.insertMessage(
            _toChatMessage(m),
            animated: false,
          );
        }
        setState(() {
          _threadId = threadId;
          _loading = false;
        });
        ChatInboxWatcher.openThreadId = threadId;
        _watchRtdb(threadId);
      } else {
        setState(() => _loading = false);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the conversation.';
        _loading = false;
      });
    }
  }

  core.TextMessage _toChatMessage(InquiryMessage m) {
    return core.TextMessage(
      id: m.messageId,
      authorId: m.senderUid,
      createdAt: m.sentAt.toUtc(),
      text: m.body,
    );
  }

  Future<void> _send(String text) async {
    final body = text.trim();
    if (body.isEmpty || _sending) return;
    // Optimistic echo — the RTDB server copy swaps it in by id on arrival.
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
    setState(() => _sending = true);
    try {
      final api = ref.read(marketplaceApiProvider);
      final client = ref.read(apiClientProvider);
      final threadId = _threadId;
      if (threadId == null) {
        final thread = await api.createInquiry(
          listingId: widget.listingId!,
          body: body,
          context: client.newContext(
            idempotencyKey: 'chat-${const Uuid().v4()}',
          ),
        );
        if (mounted) {
          setState(() => _threadId = thread.threadId);
          ChatInboxWatcher.openThreadId = thread.threadId;
          _watchRtdb(thread.threadId);
        }
      } else {
        await api.replyInquiry(
          threadId: threadId,
          body: body,
          context: client.newContext(
            idempotencyKey: 'chat-${const Uuid().v4()}',
          ),
        );
      }
    } catch (_) {
      // Honest failure: mark the optimistic message as failed rather than
      // pretending it sent.
      _pendingEcho.remove(localId);
      final echo = core.TextMessage(
        id: localId,
        authorId: _myUid,
        createdAt: DateTime.now().toUtc(),
        text: body,
      );
      await _chatController.updateMessage(
        echo,
        core.TextMessage(
          id: localId,
          authorId: _myUid,
          createdAt: echo.createdAt,
          text: body,
          failedAt: DateTime.now().toUtc(),
        ),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: OraColors.primary,
        foregroundColor: Colors.white,
        title: Row(
          children: [
            // Rental is photo-less by design (D-04) — the honest avatar is
            // the party's initial in brand styling, same as the inbox.
            CircleAvatar(
              radius: 18,
              backgroundColor: Colors.white,
              child: Text(
                (widget.otherPartyName ?? 'O')
                    .trim()
                    .characters
                    .first
                    .toUpperCase(),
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
                    widget.otherPartyName ?? 'ORA User',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    widget.title,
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
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(OraSpacing.lg),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _error!,
                          style: OraTypography.body(OraColors.textPrimary),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: OraSpacing.sm),
                        OraButton(
                          label: 'Retry',
                          onPressed: () {
                            setState(() {
                              _error = null;
                              _loading = true;
                            });
                            _load();
                          },
                        ),
                      ],
                    ),
                  ),
                )
              : chat_ui.Chat(
                  chatController: _chatController,
                  currentUserId: _myUid,
                  builders: core.Builders(
                    // Cap bubble width at 78% of the screen — long messages
                    // must wrap inside a normal bubble, not stretch edge to
                    // edge like a banner.
                    textMessageBuilder: (context, message, index,
                        {isSentByMe = false, groupStatus}) {
                      return chat_ui.SimpleTextMessage(
                        message: message,
                        index: index,
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.of(context).size.width * 0.78,
                        ),
                      );
                    },
                  ),
                  theme: core.ChatTheme(
                    colors: const core.ChatColors(
                      // Sent bubbles in brand orange; received bubbles in the
                      // app's light card cream — same pairing as the rest of
                      // the marketplace surfaces.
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
                      name: widget.otherPartyName ?? 'ORA User',
                    );
                  },
                ),
    );
  }
}

/// Threads inbox — customer conversations and the vendor's incoming messages
/// share the same list; `role` selects the server-side view.
class RentalChatInboxView extends ConsumerWidget {
  const RentalChatInboxView({required this.role, super.key});

  final String role;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: OraColors.primary,
        foregroundColor: Colors.white,
        title: const Text('Messages'),
      ),
      body: FutureBuilder<List<InquiryThread>>(
        future: ref.read(marketplaceApiProvider).inquiries(
              role: role,
              context: ref.read(apiClientProvider).newContext(),
            ),
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          final threads = snap.data ?? const <InquiryThread>[];
          if (threads.isEmpty) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(OraSpacing.lg),
                child: Text(
                  role == 'vendor'
                      ? 'No customer messages yet — they will appear here when someone chats about your listings.'
                      : 'No conversations yet — open a listing and tap Chat to message the host.',
                  style: OraTypography.body(OraColors.textSecondary),
                  textAlign: TextAlign.center,
                ),
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(OraSpacing.sm),
            itemCount: threads.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final t = threads[index];
              final otherParty =
                  role == 'vendor' ? t.guestName : 'Host';
              return ListTile(
                leading: CircleAvatar(
                  backgroundColor: OraColors.surfaceElevated,
                  child: Text(
                    otherParty.isEmpty ? '?' : otherParty[0].toUpperCase(),
                    style: OraTypography.bodyEmphasis(OraColors.primary),
                  ),
                ),
                title: Text(
                  t.listingTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                subtitle: Text(
                  '$otherParty · ${t.messageCount} message${t.messageCount == 1 ? '' : 's'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: OraTypography.caption(OraColors.textMuted),
                ),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => RentalChatView(
                        threadId: t.threadId,
                        title: t.listingTitle,
                        otherPartyName: otherParty,
                      ),
                    ),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}
