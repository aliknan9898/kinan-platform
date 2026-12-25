// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../../../routing/seller_tab.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import '../../orders/orders_module.dart';
import '../../products/products_module.dart';
import '../dashboard_module.dart';
import '../domain/seller_dashboard.dart';

/// Website `dashboard()`: greeting, shop status banner, KPI tiles, "Needs attention", last 30 days, recent orders.
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shop = ref.watch(sellerShopProvider).value;
    return ref
        .watch(sellerDashboardProvider)
        .when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(sellerDashboardProvider)),
          data: (d) => KPage(
            onRefresh: () {
              ref.invalidate(sellerShopProvider);
              ref.invalidate(sellerStatsProvider);
              ref.invalidate(platformSupplierProvider);
              return ref.refresh(sellerDashboardProvider.future);
            },
            children: [_Body(d: d, shop: shop)],
          ),
        );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.d, required this.shop});
  final SellerDashboard d;
  final SellerShop? shop;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    void go(SellerTab tab) => ref.read(sellerTabProvider.notifier).show(tab);
    final available = sellerMoney(d.balance.available);
    final kpis = [
      (t.kpiLive, '${d.count('active')}', SellerTab.products, null),
      (t.kpiReview, '${d.count('pending_review')}', SellerTab.products, null),
      (t.kpiChanges, '${d.count('rejected')}', SellerTab.products, d.count('rejected') > 0 ? k.bad : null),
      (t.kpiOrders, '${d.orderCount}', SellerTab.orders, null),
      (t.kpiAvailable, available, SellerTab.earnings, null),
      (t.kpiOnTheWay, sellerMoney(d.balance.pending), SellerTab.earnings, null),
    ];
    final platform = ref.watch(platformSupplierProvider).value;
    final attention = <(int, String, SellerTab, PillTone)>[
      if (platform == false) (d.awaitingPayment, t.attnPay, SellerTab.orders, PillTone.bad),
      (d.problems, t.attnProblems, SellerTab.orders, PillTone.bad),
      (d.count('rejected'), t.attnRejected, SellerTab.products, PillTone.bad),
      (d.count('unavailable'), t.attnUnavailable, SellerTab.products, PillTone.warn),
      (d.count('sync_errors'), t.attnSync, SellerTab.products, PillTone.warn),
      (d.preparing, t.attnPreparing, SellerTab.orders, PillTone.neutral),
      (d.count('pending_review'), t.attnReview, SellerTab.products, PillTone.neutral),
    ].where((r) => r.$1 > 0).toList();
    final moneyReady = d.balance.canWithdraw;
    final open = attention.length + (moneyReady ? 1 : 0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: AppSpacing.lg),
        // B2: welcome card with the shop's state (dot + word, never colour alone).
        KBand(
          key: const Key('dashboard.welcome'),
          title: t.hello(shop?.name ?? ''),
          subtitle: t.helloSub,
          art: KArt.store,
          children: [
            if (shop != null) ...[const SizedBox(height: 10), _StatusDot(status: shop!.status)],
            const SizedBox(height: 14),
            KButton(
              key: const Key('dashboard.add'),
              label: t.addProduct,
              variant: KButtonVariant.gold,
              onPressed: () => openAddProduct(context, ref),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        if (shop?.status == ShopStatus.paused) SellerBanner(title: t.bannerPaused, body: t.bannerPausedBody, tone: k.warn),
        if (shop?.status == ShopStatus.suspended) SellerBanner(title: t.bannerSuspended, body: t.bannerSuspendedBody, tone: k.bad),
        if (platform == false && shop != null && (!shop!.connected || shop!.renew))
          SellerBanner(title: shop!.connected ? t.supplierRenew : t.supplierNotice, body: t.websiteOnlyNotice, tone: k.warn),
        LayoutBuilder(
          builder: (context, box) => Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              for (final (i, kpi) in kpis.indexed)
                SizedBox(
                  width: MediaQuery.textScalerOf(context).scale(12) > 18 ? box.maxWidth : (box.maxWidth - AppSpacing.sm) / 2,
                  child: KPanel(
                    key: Key('kpi.$i'),
                    padding: const EdgeInsetsDirectional.all(AppSpacing.md),
                    onTap: () => go(kpi.$3),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(kpi.$1, style: type.body(size: 12, color: k.muted)),
                        const SizedBox(height: 2),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: AlignmentDirectional.centerStart,
                          child: Text(kpi.$2, style: type.display(size: 26, color: kpi.$4)),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          key: const Key('dashboard.attention'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text(t.attention, style: type.display(size: 20))),
                  if (open > 0) Text(t.attnOpen(open), style: type.body(size: 12, color: k.muted)),
                ],
              ),
              if (open == 0)
                Padding(
                  padding: const EdgeInsetsDirectional.only(top: 6),
                  child: Text(t.attnNone, style: type.body(size: 13, color: k.muted)),
                ),
              for (final r in attention)
                _AttentionRow(
                  label: r.$2,
                  trailing: KPill('${r.$1}', tone: r.$4),
                  onTap: () => go(r.$3),
                ),
              if (moneyReady)
                _AttentionRow(
                  label: t.attnMoney(available),
                  trailing: KPill(t.withdraw, tone: PillTone.ok),
                  onTap: () => go(SellerTab.earnings),
                ),
            ],
          ),
        ),
        SellerBanner(title: t.ebayNotice, body: t.websiteOnlyNotice, tone: k.jadeText),
        const _StatsPanel(),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text(t.recentOrders, style: type.display(size: 20))),
                  TextButton(onPressed: () => go(SellerTab.orders), child: KActionLabel(t.seeAll)),
                ],
              ),
              if (d.recent.isEmpty)
                Padding(
                  padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.lg),
                  child: Text(
                    t.noOrdersYet,
                    textAlign: TextAlign.center,
                    style: type.body(size: 13, color: k.muted),
                  ),
                )
              else
                for (final o in d.recent.take(5)) SellerOrderCard(order: o),
            ],
          ),
        ),
      ],
    );
  }
}

/// `.attn-list a`: one thing to look at, linking to the screen that fixes it.
class _AttentionRow extends StatelessWidget {
  const _AttentionRow({required this.label, required this.trailing, required this.onTap});
  final String label;
  final Widget trailing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Container(
      constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget),
      decoration: BoxDecoration(
        border: BorderDirectional(top: BorderSide(color: context.k.line)),
      ),
      padding: const EdgeInsetsDirectional.symmetric(vertical: 10, horizontal: 4),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        spacing: AppSpacing.sm,
        runSpacing: 4,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(label, style: KinanType.of(context).body(size: 14, weight: FontWeight.w600)),
          trailing,
        ],
      ),
    ),
  );
}

/// Website `#stats` panel: views · orders · revenue, a bar per day, the ten most viewed products.
/// Like the website it disappears when the numbers cannot be loaded (the rest of the dashboard still works).
class _StatsPanel extends ConsumerWidget {
  const _StatsPanel();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final st = ref.watch(sellerStatsProvider).value;
    if (st == null) return const SizedBox.shrink();
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final max = st.perDay.fold<int>(1, (m, d) => d.$2 > m ? d.$2 : m);
    final head = type.body(size: 12, weight: FontWeight.w700, color: k.muted);
    final cell = type.body(size: 13);
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: AppSpacing.md),
      child: KPanel(
        key: const Key('dashboard.stats'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: AppSpacing.sm,
              children: [
                Text(t.statsTitle, style: type.display(size: 20)),
                Text(t.statsLine(st.views, st.orders, sellerMoney(st.revenue)), style: type.body(size: 13, color: k.muted)),
              ],
            ),
            if (st.perDay.isNotEmpty)
              Semantics(
                label: t.statsChartLabel,
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(vertical: 10),
                  child: SizedBox(
                    height: 60,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      spacing: 2,
                      children: [
                        for (final (day, n) in st.perDay)
                          Expanded(
                            child: Tooltip(
                              message: '$day: $n',
                              child: FractionallySizedBox(
                                heightFactor: (n / max).clamp(.04, 1.0),
                                alignment: AlignmentDirectional.bottomCenter,
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: k.jade.withValues(alpha: .75),
                                    borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                  ),
                                  child: const SizedBox.expand(),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            if (st.products.isEmpty)
              Padding(
                padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
                child: Text(t.statsEmpty, style: type.body(size: 13, color: k.muted)),
              )
            else
              Table(
                columnWidths: const {0: FlexColumnWidth(), 1: IntrinsicColumnWidth(), 2: IntrinsicColumnWidth(), 3: IntrinsicColumnWidth()},
                defaultVerticalAlignment: TableCellVerticalAlignment.middle,
                children: [
                  TableRow(
                    children: [
                      for (final h in [t.statProduct, t.statViews, t.statOrders, t.statConversion])
                        Padding(
                          padding: const EdgeInsetsDirectional.fromSTEB(0, 6, 8, 6),
                          child: Text(h, style: head),
                        ),
                    ],
                  ),
                  for (final p in st.products.take(10))
                    TableRow(
                      key: ValueKey('stats.${p.id}'),
                      decoration: BoxDecoration(
                        border: Border(top: BorderSide(color: k.line)),
                      ),
                      children: [
                        Padding(
                          padding: const EdgeInsetsDirectional.fromSTEB(0, 8, 8, 8),
                          child: Text(p.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: cell),
                        ),
                        Padding(
                          padding: const EdgeInsetsDirectional.only(end: 8),
                          child: Text('${p.views}', style: cell),
                        ),
                        Padding(
                          padding: const EdgeInsetsDirectional.only(end: 8),
                          child: Text('${p.orders}', style: cell),
                        ),
                        Text(p.conversion == null ? '—' : '${_pct(p.conversion!)}%', style: cell),
                      ],
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

/// JavaScript number text, as the website prints it: 3 → "3", 2.5 → "2.5".
String _pct(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toString();

/// "● Active" / "● Paused" … on the welcome card.
class _StatusDot extends StatelessWidget {
  const _StatusDot({required this.status});
  final ShopStatus status;

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final (String label, Color color) = switch (status) {
      ShopStatus.active => (t.shopActive, k.ok),
      ShopStatus.pending => (t.shopPending, k.warn),
      ShopStatus.paused => (t.shopPaused, k.warn),
      ShopStatus.suspended => (t.shopSuspended, k.bad),
      ShopStatus.other => ('', k.muted),
    };
    if (label.isEmpty) return const SizedBox.shrink();
    final text = label[0].toUpperCase() + label.substring(1);
    // On its own light pill: the state colours stay readable on the brand band.
    return Container(
      key: const Key('dashboard.status'),
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: k.surface, borderRadius: AppRadius.pill),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            text,
            style: KinanType.of(context).body(size: 13, weight: FontWeight.w600, color: color),
          ),
        ],
      ),
    );
  }
}
