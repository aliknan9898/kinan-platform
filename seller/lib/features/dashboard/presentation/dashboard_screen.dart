// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_shop/core/theme/app_colors.dart';
import 'package:kinan_shop/core/theme/app_theme.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:kinan_shop/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../../../routing/seller_tab.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import '../../orders/presentation/order_card.dart';
import '../dashboard_module.dart';
import '../domain/seller_dashboard.dart';

/// Website `dashboard()`: greeting, shop status banner, KPI tiles, "Needs attention", recent orders.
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
    final available = formatMoney(d.balance.available);
    final kpis = [
      (t.kpiLive, '${d.count('active')}', SellerTab.products, null),
      (t.kpiReview, '${d.count('pending_review')}', SellerTab.products, null),
      (t.kpiChanges, '${d.count('rejected')}', SellerTab.products, d.count('rejected') > 0 ? k.bad : null),
      (t.kpiOrders, '${d.orderCount}', SellerTab.orders, null),
      (t.kpiAvailable, available, SellerTab.earnings, null),
      (t.kpiOnTheWay, formatMoney(d.balance.pending), SellerTab.earnings, null),
    ];
    final attention = <(int, String, SellerTab, PillTone)>[
      (d.awaitingPayment, t.attnPay, SellerTab.orders, PillTone.bad),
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
        SellerPageHead(t.hello(shop?.name ?? ''), subtitle: t.helloSub),
        if (shop?.status == ShopStatus.paused) SellerBanner(title: t.bannerPaused, body: t.bannerPausedBody, tone: k.warn),
        if (shop?.status == ShopStatus.suspended) SellerBanner(title: t.bannerSuspended, body: t.bannerSuspendedBody, tone: k.bad),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: AppSpacing.sm,
          crossAxisSpacing: AppSpacing.sm,
          childAspectRatio: 2.1,
          children: [
            for (final (i, kpi) in kpis.indexed)
              KPanel(
                key: Key('kpi.$i'),
                padding: const EdgeInsetsDirectional.all(AppSpacing.md),
                onTap: () => go(kpi.$3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      kpi.$1,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(size: 12, color: k.muted),
                    ),
                    const SizedBox(height: 2),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(kpi.$2, style: type.h2.copyWith(color: kpi.$4)),
                    ),
                  ],
                ),
              ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        KPanel(
          key: const Key('dashboard.attention'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text(t.attention, style: type.h3)),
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
        const SizedBox(height: AppSpacing.md),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text(t.recentOrders, style: type.h3)),
                  TextButton(onPressed: () => go(SellerTab.orders), child: Text(t.seeAll)),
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
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: KinanType.of(context).body(size: 14, weight: FontWeight.w600)),
          ),
          const SizedBox(width: AppSpacing.sm),
          trailing,
        ],
      ),
    ),
  );
}
