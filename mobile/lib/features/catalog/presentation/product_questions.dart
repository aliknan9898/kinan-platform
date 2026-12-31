// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import 'ai_consent.dart';

/// `#qa` of the product page: ask about the product, and what others asked. Guests read; asking needs an account.
class ProductQuestions extends ConsumerStatefulWidget {
  const ProductQuestions({super.key, required this.listingId});
  final String listingId;

  @override
  ConsumerState<ProductQuestions> createState() => _ProductQuestionsState();
}

class _ProductQuestionsState extends ConsumerState<ProductQuestions> {
  /// The server's limits (`ask()` in src/services/assistant.js).
  static const _min = 6, _max = 400;
  final _text = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _ask() async {
    if (_sending) return;
    final t = AppLocalizations.of(context);
    if (!ref.read(sessionProvider).isSignedIn) {
      showKToast(context, t.linkSignInTitle);
      ref.read(shellTabProvider.notifier).show(ShellTab.account);
      return;
    }
    final question = _text.text.trim();
    if (question.length < _min) return setState(() => _error = t.qaTooShort);
    // The question goes to an AI company: ask before the first one (App Store 5.1.2(i)).
    if (!await ensureAiConsent(context, ref) || !mounted || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref.read(catalogRepositoryProvider).askQuestion(widget.listingId, question);
      if (!mounted) return;
      _text.clear();
      ref.invalidate(productQuestionsProvider(widget.listingId));
    } catch (e) {
      if (mounted) setState(() => _error = errorText(t, e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final muted = type.body(size: 13, color: k.muted);
    final questions = ref.watch(productQuestionsProvider(widget.listingId)).value ?? const [];
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 8,
        children: [
          Text(t.qaTitle, style: type.h3),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: TextField(
                  key: const Key('qa.text'),
                  controller: _text,
                  maxLength: _max,
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _ask(),
                  decoration: InputDecoration(hintText: t.qaHint, counterText: ''),
                ),
              ),
              KButton(key: const Key('qa.ask'), label: t.qaAsk, busy: _sending, onPressed: _ask),
            ],
          ),
          if (_error != null) KErrorText(_error!, key: const Key('qa.error')),
          Text(t.qaNote, style: muted),
          for (final q in questions)
            Container(
              padding: const EdgeInsetsDirectional.symmetric(vertical: 10),
              decoration: BoxDecoration(
                border: Border(bottom: BorderSide(color: k.line)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 4,
                children: [
                  Text(q.question, style: type.body(weight: FontWeight.w700)),
                  if (q.answer != null) Text(q.answer!, style: type.body(size: 14)),
                  Text(q.answer == null ? t.qaWaiting : (q.byAssistant ? t.qaByAssistant : t.qaByKinan), style: muted),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
