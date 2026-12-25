// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_async.dart';
import '../../../core/admin_ui.dart';
import '../../../l10n/admin_localizations.dart';
import '../orders_module.dart';

const _tabular = [FontFeature.tabularFigures()];

String orderFilterLabel(AdminLocalizations t, String status) => switch (status) {
  'paid' => t.statusPaid,
  'procuring' => t.statusProcuring,
  'attention' => t.statusAttention,
  'shipped' => t.statusShipped,
  'delivered' => t.statusDelivered,
  'cancelled' => t.statusCancelled,
  _ => t.filterAll,
};

PillTone orderTone(String status) => switch (status) {
  'attention' || 'cancelled' || 'refunded' => PillTone.bad,
  'pending_payment' || 'procuring' => PillTone.warn,
  'delivered' => PillTone.ok,
  _ => PillTone.neutral,
};

/// D3 Orders: newest first, filtered by status; a row opens the order.
class OrdersScreen extends ConsumerWidget {
  const OrdersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final filter = ref.watch(orderFilterProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: KinanTouch.min + 8,
          child: SingleChildScrollView(
            key: const Key('orders.filters'),
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.lg, vertical: 4),
            child: Row(
              children: [
                for (final f in orderFilters)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(end: AppSpacing.sm),
                    child: ChoiceChip(
                      key: Key('orders.filter.${f.isEmpty ? 'all' : f}'),
                      label: Text(orderFilterLabel(t, f)),
                      selected: f == filter,
                      onSelected: (_) => ref.read(orderFilterProvider.notifier).set(f),
                    ),
                  ),
              ],
            ),
          ),
        ),
        Expanded(
          child: adminAsync(
            ref.watch(ordersProvider),
            retry: () => ref.invalidate(ordersProvider),
            data: (rows) => KPage(
              key: const Key('orders.list'),
              onRefresh: () => ref.refresh(ordersProvider.future),
              children: [
                const SizedBox(height: AppSpacing.sm),
                if (rows.isEmpty)
                  KEmptyState(key: const Key('orders.empty'), art: KArt.neworder, title: t.noOrders, message: t.noOrdersBody)
                else
                  for (final o in rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                      child: _OrderTile(o: o),
                    ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _OrderTile extends StatelessWidget {
  const _OrderTile({required this.o});
  final OrderRow o;

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return KPanel(
      key: Key('order.${o.id}'),
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => OrderScreen(id: o.id, ref: o.ref),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '#${o.ref}',
                  style: type.body(weight: FontWeight.w700),
                  textDirection: TextDirection.ltr,
                  textAlign: TextAlign.start,
                ),
              ),
              Text(
                adminMoney(o.totalMinor / 100, o.currency),
                style: type.body(weight: FontWeight.w700).copyWith(fontFeatures: _tabular),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [if (o.buyer.isNotEmpty) o.buyer, if (o.destination.isNotEmpty) o.destination].join(' · '),
            style: type.body(size: 13, color: k.muted),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              KPill(o.statusLabel, key: Key('order.${o.id}.status'), tone: orderTone(o.status)),
              Text(t.itemsCount(o.items), style: type.body(size: 12, color: k.muted)),
              if (o.testPayment) KPill(t.testPayment, tone: PillTone.warn),
              if (o.createdAt != null) Text(adminTime(o.createdAt!), style: type.body(size: 12, color: k.muted)),
            ],
          ),
        ],
      ),
    );
  }
}

/// One order: what was bought, from which shops, where it goes and what happened so far. Cancelling, refunding and
/// buying from suppliers stay on the website.
class OrderScreen extends ConsumerWidget {
  const OrderScreen({super.key, required this.id, required this.ref});
  final String id;
  final String ref;

  @override
  Widget build(BuildContext context, WidgetRef wref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return AdminSubPage(
      title: '#$ref',
      child: adminAsync(
        wref.watch(orderDetailProvider(id)),
        retry: () => wref.invalidate(orderDetailProvider(id)),
        data: (d) {
          String money(int minor) => adminMoney(minor / 100, d.row.currency);
          Widget amount(String label, int minor, {bool strong = false, Key? key}) => Padding(
            padding: const EdgeInsets.symmetric(vertical: 2),
            child: Row(
              children: [
                Expanded(
                  child: Text(label, style: type.body(color: strong ? k.ink : k.muted)),
                ),
                Text(
                  money(minor),
                  key: key,
                  style: type.body(weight: strong ? FontWeight.w700 : FontWeight.w500).copyWith(fontFeatures: _tabular),
                ),
              ],
            ),
          );
          return KPage(
            key: const Key('order.detail'),
            onRefresh: () => wref.refresh(orderDetailProvider(id).future),
            children: [
              const SizedBox(height: AppSpacing.md),
              Row(
                children: [
                  KPill(d.row.statusLabel, key: const Key('order.status'), tone: orderTone(d.row.status)),
                  if (d.row.testPayment) ...[const SizedBox(width: 6), KPill(t.testPayment, tone: PillTone.warn)],
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              KPanel(
                key: const Key('order.lines'),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(t.orderItems, style: type.h3),
                    const SizedBox(height: AppSpacing.sm),
                    for (final l in d.lines)
                      Padding(
                        padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(l.title, style: type.body(weight: FontWeight.w600)),
                                  if (l.props.isNotEmpty) Text(l.props, style: type.body(size: 12, color: k.muted)),
                                ],
                              ),
                            ),
                            Text(
                              '\u2066${l.qty} × ${money(l.priceMinor)}\u2069',
                              style: type.body(size: 13).copyWith(fontFeatures: _tabular),
                            ),
                          ],
                        ),
                      ),
                    const Divider(),
                    amount(t.subtotal, d.subtotalMinor),
                    amount(t.shipping, d.shippingMinor),
                    amount(t.total, d.row.totalMinor, strong: true, key: const Key('order.total')),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              KPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(t.deliverTo, style: type.h3),
                    const SizedBox(height: 4),
                    Text(
                      [if (d.recipient.isNotEmpty) d.recipient, if (d.row.destination.isNotEmpty) d.row.destination].join(' · '),
                      style: type.body(),
                    ),
                    if (d.row.buyer.isNotEmpty)
                      Text(
                        d.row.buyer,
                        style: type.body(size: 13, color: k.muted),
                        textDirection: TextDirection.ltr,
                      ),
                  ],
                ),
              ),
              if (d.subOrders.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                KPanel(
                  key: const Key('order.suborders'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(t.subOrders, style: type.h3),
                      const SizedBox(height: AppSpacing.sm),
                      for (final s in d.subOrders)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            children: [
                              Expanded(child: Text(s.shop.isEmpty ? '—' : s.shop, style: type.body())),
                              KPill(s.statusLabel),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ],
              if (d.timeline.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                KPanel(
                  key: const Key('order.timeline'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(t.history, style: type.h3),
                      const SizedBox(height: AppSpacing.sm),
                      for (final e in d.timeline.reversed.take(12))
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(child: Text(e.event, style: type.body(size: 13))),
                              Text(adminTime(e.at), style: type.body(size: 12, color: k.muted)),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.md),
              const WebsiteActionNote(adminTab: 'orders'),
            ],
          );
        },
      ),
    );
  }
}
