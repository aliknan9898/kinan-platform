// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_async.dart';
import '../../../core/admin_ui.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../money_module.dart';

const _tabular = [FontFeature.tabularFigures()];

String payoutStatusLabel(AdminLocalizations t, String s) => switch (s) {
  'requested' => t.payoutRequested,
  'paid' => t.payoutPaid,
  'rejected' => t.payoutRejected,
  _ => s,
};

/// D8 Money, read-only: seller withdrawals (Seller withdrawals section) and the ledger (Reports and ledger
/// section). Nothing here moves money; those steps stay on the website.
class MoneyScreen extends ConsumerWidget {
  const MoneyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final account = ref.watch(adminAccountProvider).value;
    final payouts = account?.sees('payouts') ?? false;
    final ledger = account?.sees('reports') ?? false;
    return AdminSubPage(
      title: t.moneyTitle,
      child: KPage(
        key: const Key('money.page'),
        onRefresh: () async {
          if (payouts) ref.invalidate(payoutsProvider);
          if (ledger) ref.invalidate(ledgerProvider);
        },
        children: [
          const SizedBox(height: AppSpacing.md),
          const WebsiteActionNote(adminTab: 'payouts'),
          if (ledger) ...[const SizedBox(height: AppSpacing.md), const _Ledger()],
          if (payouts) ...[const SizedBox(height: AppSpacing.md), const _Payouts()],
        ],
      ),
    );
  }
}

/// A panel's own states inside a page (the page keeps scrolling): small loading, error and No access.
Widget _inline<T>(AsyncValue<T> v, VoidCallback retry, Widget Function(T) data) => switch (v) {
  AsyncData(:final value) => data(value),
  AsyncError(:final error) when isForbidden(error) => const SizedBox(height: 280, child: NoAccessView()),
  AsyncError(:final error) => SizedBox(
    height: 280,
    child: ErrorView(error: error, onRetry: retry),
  ),
  _ => const SizedBox(height: 120, child: LoadingView()),
};

class _Ledger extends ConsumerWidget {
  const _Ledger();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    String gbp(int minor) => adminMoney(minor / 100, 'GBP');
    return _inline(
      ref.watch(ledgerProvider),
      () => ref.invalidate(ledgerProvider),
      (l) => KPanel(
        key: const Key('money.ledger'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(child: Text(t.ledgerTitle, style: type.h3)),
                KPill(
                  l.balanced ? t.ledgerBalanced : t.ledgerUnbalanced,
                  key: const Key('money.ledger.balanced'),
                  tone: l.balanced ? PillTone.ok : PillTone.bad,
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            for (final (label, value) in [(t.debits, gbp(l.debitMinor)), (t.credits, gbp(l.creditMinor)), (t.postings, '${l.postings}')])
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(label, style: type.body(color: k.muted)),
                    ),
                    Text(
                      value,
                      style: type.body(weight: FontWeight.w600).copyWith(fontFeatures: _tabular),
                    ),
                  ],
                ),
              ),
            if (l.pendingApprovals > 0) ...[
              const SizedBox(height: AppSpacing.sm),
              KPill(t.pendingPurchaseApprovals(l.pendingApprovals), key: const Key('money.ledger.approvals'), tone: PillTone.warn),
            ],
            if (l.recent.isNotEmpty) ...[
              const Divider(height: AppSpacing.lg),
              for (final e in l.recent)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(e.description.isEmpty ? '—' : e.description, style: type.body(size: 13)),
                            if (e.at != null) Text(adminTime(e.at!), style: type.body(size: 12, color: k.muted)),
                          ],
                        ),
                      ),
                      Text(gbp(e.amountMinor), style: type.body(size: 13).copyWith(fontFeatures: _tabular)),
                    ],
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Payouts extends ConsumerWidget {
  const _Payouts();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return _inline(ref.watch(payoutsProvider), () => ref.invalidate(payoutsProvider), (items) {
      final waiting = items.where((p) => p.waiting).toList();
      return KPanel(
        key: const Key('money.payouts'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(t.withdrawalsTitle, style: type.h3),
            const SizedBox(height: 4),
            Text(
              waiting.isEmpty
                  ? t.noWithdrawalsWaiting
                  : t.withdrawalsWaiting(
                      waiting.length,
                      adminMoney(waiting.fold(0, (a, p) => a + p.amountMinor) / 100, waiting.first.currency),
                    ),
              key: const Key('money.payouts.summary'),
              style: type.body(color: k.muted),
            ),
            const SizedBox(height: AppSpacing.sm),
            for (final p in items.take(30))
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: Row(
                  key: Key('payout.${p.id}'),
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p.shop.isEmpty ? '—' : p.shop, style: type.body(weight: FontWeight.w600)),
                          Text(
                            [
                              t.netAfterFee(adminMoney(p.netMinor / 100, p.currency)),
                              if (p.createdAt != null) adminTime(p.createdAt!),
                            ].join(' · '),
                            style: type.body(size: 12, color: k.muted),
                          ),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          adminMoney(p.amountMinor / 100, p.currency),
                          style: type.body(weight: FontWeight.w700).copyWith(fontFeatures: _tabular),
                        ),
                        KPill(
                          payoutStatusLabel(t, p.status),
                          tone: p.waiting ? PillTone.warn : (p.status == 'paid' ? PillTone.ok : PillTone.neutral),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
          ],
        ),
      );
    });
  }
}
