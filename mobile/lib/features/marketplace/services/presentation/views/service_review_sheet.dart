import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../app/di/providers.dart';
import '../../../../../app/theme/ora_colors.dart';
import '../../../../../app/theme/ora_spacing.dart';
import '../../../../../app/theme/ora_typography.dart';
import '../../../../../app/theme/widgets/ora_button.dart';
import '../../../data/services_models.dart';
import '../../../data/services_providers.dart';

/// Review composer — shown after the completion handshake verifies. Offers
/// both the listing (product) review and the provider (seller) review;
/// each can only be submitted once per verified interaction, enforced
/// server-side.
class ServiceReviewSheet extends ConsumerStatefulWidget {
  const ServiceReviewSheet({required this.thread, super.key});

  final ServiceInquiryThread thread;

  @override
  ConsumerState<ServiceReviewSheet> createState() =>
      _ServiceReviewSheetState();
}

class _ServiceReviewSheetState extends ConsumerState<ServiceReviewSheet> {
  int _listingRating = 0;
  int _providerRating = 0;
  final _textController = TextEditingController();
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    if (_listingRating == 0 && _providerRating == 0) {
      setState(() => _error = 'Tap the stars to rate the service, the provider, or both.');
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    final mutations = ref.read(serviceMutationsProvider);
    final text = _textController.text.trim();
    try {
      if (_listingRating > 0) {
        await mutations.createReview(
          threadId: widget.thread.threadId,
          targetType: 'listing',
          rating: _listingRating,
          text: text.isEmpty ? null : text,
        );
      }
      if (_providerRating > 0) {
        await mutations.createReview(
          threadId: widget.thread.threadId,
          targetType: 'provider',
          rating: _providerRating,
          text: text.isEmpty ? null : text,
        );
      }
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = ref
            .read(failureMapperProvider)
            .fromException(error)
            .userMessage;
      });
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: OraSpacing.md,
        right: OraSpacing.md,
        top: OraSpacing.lg,
        bottom: MediaQuery.of(context).viewInsets.bottom + OraSpacing.lg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Review ${widget.thread.listingTitle}',
            style: OraTypography.sectionTitle(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Text(
            'Only verified completions can be reviewed.',
            style: OraTypography.caption(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.md),
          _Stars(
            label: 'This service',
            rating: _listingRating,
            onChanged: (v) => setState(() => _listingRating = v),
          ),
          const SizedBox(height: OraSpacing.sm),
          _Stars(
            label: 'The provider overall',
            rating: _providerRating,
            onChanged: (v) => setState(() => _providerRating = v),
          ),
          const SizedBox(height: OraSpacing.md),
          TextField(
            controller: _textController,
            maxLines: 3,
            minLines: 2,
            maxLength: 1000,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(
              hintText: 'Tell others how it went (optional)…',
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: OraSpacing.xs),
              child: Text(
                _error!,
                style: OraTypography.caption(OraColors.danger),
              ),
            ),
          SizedBox(
            width: double.infinity,
            child: OraButton(
              label: _submitting ? 'Submitting…' : 'Submit review',
              onPressed: _submitting ? null : _submit,
            ),
          ),
        ],
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  const _Stars({
    required this.label,
    required this.rating,
    required this.onChanged,
  });

  final String label;
  final int rating;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(label, style: OraTypography.body(OraColors.textPrimary)),
        ),
        for (var i = 1; i <= 5; i++)
          GestureDetector(
            onTap: () => onChanged(i == rating ? 0 : i),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Icon(
                i <= rating ? Icons.star_rounded : Icons.star_outline_rounded,
                color: i <= rating ? OraColors.gold : OraColors.starEmpty,
                size: 28,
              ),
            ),
          ),
      ],
    );
  }
}
