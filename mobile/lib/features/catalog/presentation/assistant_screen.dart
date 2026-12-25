// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_account/report_sheet.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import 'ai_consent.dart';
import 'product_tile.dart';

/// KINAN's AI shopping assistant: the shopper describes what they want ("a gift for my mum under 30"), the server's
/// AI (ChatGPT, Claude or Gemini) turns it into searches and picks Kinan products. Guests can use it.
class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  static Route<void> route() => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/assistant'),
    builder: (_) => const AssistantScreen(),
  );

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantState();
}

class _AssistantState extends ConsumerState<AssistantScreen> {
  final _text = TextEditingController();
  final _scroll = ScrollController();

  @override
  void dispose() {
    _text.dispose();
    _scroll.dispose();
    super.dispose();
  }

  String get _lang => Localizations.localeOf(context).languageCode == 'ar' ? 'ar' : 'en';

  Future<void> _send() async {
    final text = _text.text;
    if (text.trim().isEmpty || ref.read(assistantControllerProvider).busy) return;
    if (!await ensureAiConsent(context, ref) || !mounted) return;
    _text.clear();
    unawaited(ref.read(assistantControllerProvider.notifier).send(text, lang: _lang));
  }

  Future<void> _report(String answer) async {
    final sent = await showReportSheet(context, kind: ReportKind.assistant, text: answer);
    if (sent && mounted) showKToast(context, AccountLocalizations.of(context).reportSent);
  }

  void _toEnd() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (_scroll.hasClients) {
      _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    }
  });

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final state = ref.watch(assistantControllerProvider);
    ref.listen(assistantControllerProvider, (a, b) {
      if (a?.turns.length != b.turns.length || a?.busy != b.busy) _toEnd();
    });
    return Scaffold(
      appBar: AppBar(title: Text(t.assistantTitle)),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: ListView(
                key: const Key('assistant.list'),
                controller: _scroll,
                padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                children: [
                  _Bubble(text: t.assistantIntro, fromShopper: false),
                  Text(
                    t.aiNote,
                    key: const Key('assistant.aiNote'),
                    style: KinanType.of(context).body(size: 13, color: k.muted),
                  ),
                  for (final turn in state.turns) ...[
                    if (turn.fromShopper)
                      _Bubble(text: turn.text, fromShopper: true)
                    else
                      Row(
                        children: [
                          Flexible(child: _Bubble(text: turn.text, fromShopper: false)),
                          IconButton(
                            key: const Key('assistant.report'),
                            tooltip: AccountLocalizations.of(context).report,
                            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                            icon: Icon(Icons.flag_outlined, size: 20, color: k.muted),
                            onPressed: () => _report(turn.text),
                          ),
                        ],
                      ),
                    if (turn.products.isNotEmpty) ProductStrip(products: turn.products),
                  ],
                  if (state.busy)
                    const Padding(
                      padding: EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
                      child: Align(alignment: AlignmentDirectional.centerStart, child: LoadingView()),
                    ),
                  if (state.error != null)
                    Padding(
                      padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            errorText(t, state.error),
                            key: const Key('assistant.error'),
                            style: TextStyle(color: k.bad),
                          ),
                          KButton(
                            label: t.retry,
                            small: true,
                            variant: KButtonVariant.ghost,
                            onPressed: () => ref.read(assistantControllerProvider.notifier).retry(lang: _lang),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, AppSpacing.sm, AppSpacing.sm, AppSpacing.sm),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      key: const Key('assistant.field'),
                      controller: _text,
                      minLines: 1,
                      maxLines: 4,
                      maxLength: 600,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: InputDecoration(hintText: t.assistantHint, counterText: ''),
                    ),
                  ),
                  IconButton(
                    key: const Key('assistant.send'),
                    tooltip: t.assistantSend,
                    onPressed: state.busy ? null : _send,
                    icon: Icon(Icons.send_rounded, color: state.busy ? k.muted : k.jadeText),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.text, required this.fromShopper});
  final String text;
  final bool fromShopper;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Align(
      alignment: fromShopper ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
      widthFactor: fromShopper ? null : 1,
      child: Container(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .8),
        margin: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.xs),
        padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm + 2),
        decoration: BoxDecoration(color: fromShopper ? k.jadeSoft : k.chip, borderRadius: BorderRadius.circular(16)),
        child: Text(text, style: TextStyle(color: k.ink, height: 1.35)),
      ),
    );
  }
}
