// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/error/api_exception.dart';
import '../../../core/money/money.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';
import '../assistant_module.dart';
import '../domain/assistant.dart';

class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _send(String value) {
    final text = value.trim();
    if (text.isEmpty || text.length > 600 || ref.read(assistantControllerProvider).sending) return;
    final prices = ref.read(displayPricesProvider).value;
    final currency = prices?.currency ?? ref.read(chosenCurrencyProvider) ?? FxRates.currencyForCountry(ref.read(deviceCountryProvider));
    final lang = Localizations.localeOf(context).languageCode;
    _text.clear();
    unawaited(ref.read(assistantControllerProvider.notifier).send(text, currency: currency, lang: lang));
  }

  String _error(AppLocalizations t, Object error) {
    if (error is ApiException) {
      if (error.statusCode == 503) return t.assistantUnavailable;
      if (error.kind == ApiErrorKind.rateLimited) return t.assistantRateLimited;
      if (error.kind == ApiErrorKind.network || error.kind == ApiErrorKind.timeout) return t.errorNetwork;
    }
    return t.errorGeneric;
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(assistantControllerProvider);
    ref.watch(displayPricesProvider);
    ref.listen(sessionProvider.select((s) => s.user?.id), (_, _) => _text.clear());
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final entries = [...state.messages, if (state.pending != null) state.pending!];
    return StorePage(
      showSearch: false,
      child: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 12, AppSpacing.page, 4),
              child: Row(
                children: [
                  Expanded(child: Text(t.assistantTitle, style: type.h2)),
                  TextButton(
                    onPressed: entries.isEmpty || state.sending
                        ? null
                        : () {
                            _text.clear();
                            ref.read(assistantControllerProvider.notifier).clear();
                          },
                    child: Text(t.assistantReset),
                  ),
                ],
              ),
            ),
            if (!state.consented)
              Expanded(
                child: ListView(
                  padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                  children: [
                    KPanel(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(t.assistantWelcome, style: type.h2),
                          const SizedBox(height: 12),
                          Text(t.assistantPrivacy, style: type.body()),
                          const SizedBox(height: 12),
                          KButton(
                            key: const Key('assistant.consent'),
                            label: t.assistantConsent,
                            onPressed: ref.read(assistantControllerProvider.notifier).consent,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              )
            else
              Expanded(
                child: ListView(
                  key: const Key('assistant.messages'),
                  reverse: true,
                  padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                  children: [
                    if (state.error != null)
                      KPanel(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(_error(t, state.error!), style: type.body(color: k.bad)),
                            const SizedBox(height: 8),
                            KButton(
                              key: const Key('assistant.retry'),
                              label: t.assistantRetry,
                              onPressed: () => _send(state.pending!.text),
                            ),
                          ],
                        ),
                      ),
                    if (state.sending)
                      Padding(
                        key: const Key('assistant.loading'),
                        padding: const EdgeInsetsDirectional.all(12),
                        child: Semantics(label: t.assistantThinking, child: const LoadingView()),
                      ),
                    for (final message in entries.reversed) _Message(message: message),
                    Text(t.assistantPrivacy, style: type.body(size: 13, color: k.muted)),
                    if (entries.isEmpty)
                      Padding(
                        padding: const EdgeInsetsDirectional.only(bottom: 12),
                        child: Text(t.assistantWelcome, style: type.h2),
                      ),
                  ],
                ),
              ),
            if (state.consented)
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 4, AppSpacing.page, 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: TextField(
                        key: const Key('assistant.input'),
                        controller: _text,
                        maxLength: 600,
                        maxLines: 2,
                        minLines: 1,
                        enabled: !state.sending,
                        decoration: InputDecoration(hintText: t.assistantHint),
                        textInputAction: TextInputAction.send,
                        onSubmitted: _send,
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      height: 48,
                      child: KButton(
                        key: const Key('assistant.send'),
                        label: t.assistantSend,
                        onPressed: state.sending ? null : () => _send(_text.text),
                      ),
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

class _Message extends StatelessWidget {
  const _Message({required this.message});
  final AssistantMessage message;

  @override
  Widget build(BuildContext context) {
    final user = message.role == AssistantRole.user;
    final k = context.k;
    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: 10),
      child: Column(
        crossAxisAlignment: user ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          KPanel(
            color: user ? k.jadeSoft : k.surface,
            child: Text(message.text, style: KinanType.of(context).body(color: k.ink)),
          ),
          for (final item in message.items)
            Padding(
              padding: const EdgeInsetsDirectional.only(top: 8),
              child: _Product(item: item),
            ),
        ],
      ),
    );
  }
}

class _Product extends ConsumerWidget {
  const _Product({required this.item});
  final AssistantItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final type = KinanType.of(context);
    final k = context.k;
    final lang = Localizations.localeOf(context).languageCode;
    final price = ref.watch(displayPricesProvider).value?.show(item.price) ?? item.price;
    final title = item.titleFor(lang);
    return KPanel(
      key: Key('assistant.product.${item.id}'),
      onTap: () => Navigator.of(context).push(CatalogRoutes.product(item.id)),
      padding: const EdgeInsetsDirectional.all(10),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: AppRadius.md,
            child: SizedBox.square(dimension: 72, child: NetImage(item.imageUrl, label: title, decodeWidth: 72)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: type.body(weight: FontWeight.w600),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  formatMoney(price),
                  style: type.body(color: k.jade, weight: FontWeight.w700),
                ),
                if (item.why != null) Text(item.why!, style: type.body(size: 13, color: k.muted)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
