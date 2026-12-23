// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart' show yuanText, sellerMoney;
import '../../../l10n/seller_localizations.dart';
import '../../../l10n/server_labels.dart';
import '../domain/seller_order.dart';
import 'order_messages.dart';

/// Order reference wrapped in a left-to-right isolate (U+2066 … U+2069), so "#REF" keeps its
/// order inside Arabic text instead of merging with the date next to it.
String orderRefLabel(String id) => '\u2066#${orderRef(id)}\u2069';

String orderRef(String id) => (id.length > 8 ? id.substring(id.length - 8) : id).toUpperCase();

PillTone _orderTone(String status) => switch (status) {
  'delivered' || 'shipped' => PillTone.ok,
  'cancelled' || 'refunded' => PillTone.bad,
  _ => PillTone.warn,
};

PillTone _purchaseTone(SellerPurchase p) {
  if (p.direct) {
    return switch (p.status) {
      'AE_SHIPPED' || 'AE_DELIVERED' => PillTone.ok,
      'AE_CANCELLED' => PillTone.bad,
      _ => PillTone.warn,
    };
  }
  if (p.awaitingPayment) return PillTone.warn;
  if (p.status.contains('CREATE_FAILED') || p.status.contains('TRADE_CLOSED')) return PillTone.bad;
  return PillTone.ok;
}

/// Website `orderRow()`: thumbnail, first title (+N), "#REF · date · N items", revenue and status pills; opens to the
/// lines and the supplier purchase.
class SellerOrderCard extends StatefulWidget {
  const SellerOrderCard({super.key, required this.order, this.onRemove});
  final SellerOrder order;

  /// Cancelled orders: "Remove from my list" (website `data-ohide`).
  final VoidCallback? onRemove;

  @override
  State<SellerOrderCard> createState() => _SellerOrderCardState();
}

class _SellerOrderCardState extends State<SellerOrderCard> {
  bool _messages = false;

  @override
  Widget build(BuildContext context) {
    final order = widget.order;
    final onRemove = widget.onRemove;
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final o = order;
    final p = o.purchase;
    final compact = MediaQuery.sizeOf(context).width < 360 || MediaQuery.textScalerOf(context).scale(14) > 19;
    final pic = o.lines.map((l) => l.imageUrl).nonNulls.firstOrNull;
    final pills = <Widget>[
      if (p != null && p.direct)
        KPill(serverLabel(t, p.statusLabel), tone: _purchaseTone(p))
      else ...[
        KPill(serverLabel(t, o.statusLabel), tone: _orderTone(o.status)),
        if (p != null)
          KPill(p.manual ? serverLabel(t, p.statusLabel) : t.supplierStatus(serverLabel(t, p.statusLabel)), tone: _purchaseTone(p)),
      ],
    ];
    return Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      // Own transparent Material: the tile's ink shows above the panel's background.
      child: Material(
        type: MaterialType.transparency,
        child: ExpansionTile(
          key: Key('order.${o.id}'),
          tilePadding: EdgeInsetsDirectional.zero,
          childrenPadding: const EdgeInsetsDirectional.only(bottom: AppSpacing.md),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Flex(
                direction: compact ? Axis.vertical : Axis.horizontal,
                crossAxisAlignment: compact ? CrossAxisAlignment.start : CrossAxisAlignment.center,
                children: [
                  ClipRRect(
                    borderRadius: AppRadius.md,
                    child: ColoredBox(
                      color: k.soft,
                      child: SizedBox.square(dimension: 48, child: pic == null ? null : NetImage(pic)),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Flexible(
                    flex: compact ? 0 : 1,
                    fit: FlexFit.tight,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text.rich(
                          TextSpan(
                            text: o.lines.firstOrNull?.title ?? '',
                            children: [
                              if (o.lines.length > 1)
                                TextSpan(
                                  text: ' +${o.lines.length - 1}',
                                  style: type.body(size: 12, color: k.muted),
                                ),
                            ],
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: type.body(size: 14, weight: FontWeight.w700),
                        ),
                        Text(
                          [
                            orderRefLabel(o.id),
                            if (o.placedAt != null) DateFormat.yMMMd(lang).format(o.placedAt!.toLocal()),
                            t.items(o.itemCount),
                          ].join(' · '),
                          style: type.body(size: 12, color: k.muted),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        sellerMoney(o.revenue),
                        key: Key('order.${o.id}.revenue'),
                        style: type.body(size: 14, weight: FontWeight.w700),
                      ),
                      if ((o.costCny?.minor ?? 0) > 0) Text(t.orderCost(yuanText(o.costCny!)), style: type.body(size: 12, color: k.muted)),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Wrap(spacing: 6, runSpacing: 6, children: pills),
            ],
          ),
          children: [
            // B6 privacy: the buyer's name and address never reach the seller; supplier parcels go to Kinan's warehouse.
            Container(
              key: Key('order.${o.id}.privacy'),
              margin: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
              padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.md, vertical: 10),
              decoration: BoxDecoration(color: k.marigoldSoft, borderRadius: AppRadius.md),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.shield_outlined, size: 18, color: k.marigoldText),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Text(t.orderPrivacyNote, style: type.body(size: 13, color: k.marigoldText)),
                  ),
                ],
              ),
            ),
            for (final l in o.lines)
              Padding(
                padding: const EdgeInsetsDirectional.only(bottom: 4),
                child: Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: '${l.qty}× ',
                        style: type.body(size: 13, weight: FontWeight.w700),
                      ),
                      TextSpan(text: l.title),
                      if (l.option != null)
                        TextSpan(
                          text: ' (${l.option})',
                          style: type.body(size: 13, color: k.muted),
                        ),
                    ],
                  ),
                  style: type.body(size: 13),
                ),
              ),
            for (final (i, parcel) in o.parcels.indexed) ...[
              if (o.parcels.length > 1) Text('${t.parcelTitle} ${i + 1} · ${serverLabel(t, parcel.status)}'),
              for (final tracking in parcel.numbers) SelectableText(tracking),
              if (parcel.deadline != null) Text('${t.deadlineTitle}: ${parcel.deadline}'),
              if (parcel.error != null) Text(serverLabel(t, parcel.error!), style: type.body(size: 12, color: k.bad)),
              for (final (at, text, place) in parcel.events)
                Text(
                  [
                    if (at != null) DateFormat.yMMMd(lang).format(at.toLocal()),
                    serverLabel(t, text),
                    if (place.isNotEmpty) place,
                  ].join(' · '),
                ),
            ],
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Padding(
                padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
                child: KButton(
                  key: Key('order.${o.id}.messages'),
                  label: t.messages,
                  small: true,
                  variant: KButtonVariant.quiet,
                  onPressed: () => setState(() => _messages = !_messages),
                ),
              ),
            ),
            if (_messages)
              Padding(
                padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
                child: OrderMessagesBox(orderId: o.id),
              ),
            if (onRemove != null)
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Padding(
                  padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm, bottom: AppSpacing.sm),
                  child: KButton(
                    key: Key('order.${o.id}.remove'),
                    label: t.removeFromList,
                    small: true,
                    variant: KButtonVariant.ghost,
                    onPressed: onRemove,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
