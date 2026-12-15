// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import '../../../l10n/seller_localizations.dart';
import '../domain/seller_order.dart';
import '../orders_module.dart';

/// Website order "Messages" box (`data-msgs` / `data-mbox`): this shop's thread with the customer and a reply field.
class OrderMessagesBox extends ConsumerStatefulWidget {
  const OrderMessagesBox({super.key, required this.orderId});
  final String orderId;

  @override
  ConsumerState<OrderMessagesBox> createState() => _OrderMessagesBoxState();
}

class _OrderMessagesBoxState extends ConsumerState<OrderMessagesBox> {
  final _text = TextEditingController();
  bool _sending = false;

  // Kept across a failed attempt so a retry of the same text is one message on the server.
  String? _key;
  String? _keyText;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _text.text.trim();
    if (text.isEmpty || _sending) return;
    if (_keyText != text) {
      _key = const Uuid().v4();
      _keyText = text;
    }
    setState(() => _sending = true);
    try {
      await ref.read(sellerOrdersRepositoryProvider).sendMessage(widget.orderId, text, _key!);
      if (!mounted) return;
      _text.clear();
      _key = _keyText = null;
      ref.invalidate(orderMessagesProvider(widget.orderId));
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final thread = ref.watch(orderMessagesProvider(widget.orderId));
    // The website shows an empty thread when loading fails (`.catch(() => [])`); here the error is shown instead.
    final list = switch (thread) {
      AsyncData(:final value) when value.isEmpty => Text(t.noOrderMessages, style: type.body(size: 13, color: k.muted)),
      AsyncData(:final value) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [for (final m in value) _bubble(context, m, t, lang)],
      ),
      AsyncError(:final error) => KErrorText(errorText(AppLocalizations.of(context), error)),
      _ => const Padding(
        padding: EdgeInsetsDirectional.all(AppSpacing.sm),
        child: Center(child: SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))),
      ),
    };
    return Column(
      key: Key('order.${widget.orderId}.thread'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        list,
        const SizedBox(height: AppSpacing.sm),
        Row(
          children: [
            Expanded(
              child: TextField(
                key: Key('order.${widget.orderId}.message'),
                controller: _text,
                maxLength: 2000,
                minLines: 1,
                maxLines: 4,
                textInputAction: TextInputAction.newline,
                decoration: InputDecoration(hintText: t.writeToCustomer, counterText: ''),
              ),
            ),
            const SizedBox(width: 6),
            KButton(
              key: Key('order.${widget.orderId}.send'),
              label: t.send,
              small: true,
              busy: _sending,
              onPressed: _sending ? null : _send,
            ),
          ],
        ),
      ],
    );
  }

  Widget _bubble(BuildContext context, OrderMessage m, SellerLocalizations t, String lang) {
    final k = context.k;
    final type = KinanType.of(context);
    return Container(
      margin: const EdgeInsetsDirectional.only(bottom: 6),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(color: m.fromSeller ? k.jadeSoft : k.chip, borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: m.fromSeller ? t.you : m.name,
                  style: type.body(size: 13, weight: FontWeight.w700),
                ),
                if (m.at != null)
                  TextSpan(
                    text: '  ${DateFormat.yMMMd(lang).add_Hm().format(m.at!.toLocal())}',
                    style: type.body(size: 12, color: k.muted),
                  ),
              ],
            ),
          ),
          Text(m.text, style: type.body(size: 13)),
        ],
      ),
    );
  }
}
