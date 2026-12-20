// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../domain/seller_earnings.dart';
import '../earnings_module.dart';
import 'statement_panel.dart';

/// Website `earnings()`: the four balances, how money moves, recent ledger lines and payouts. Payout accounts and
/// withdrawal requests stay in the Seller Center on the website (phase 1), reached by a real link.
class EarningsScreen extends ConsumerWidget {
  const EarningsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(sellerEarningsProvider)
      .when(
        loading: () => const LoadingView(),
        error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(sellerEarningsProvider)),
        data: (e) => KPage(onRefresh: () => ref.refresh(sellerEarningsProvider.future), children: [_Body(e)]),
      );
}

class _Body extends ConsumerWidget {
  const _Body(this.e);
  final SellerEarnings e;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final b = e.balance;
    final date = DateFormat.yMMMd(Localizations.localeOf(context).languageCode);
    final tiles = [(t.eOnTheWay, b.pending), (t.eInProgress, b.requested), (t.eWithdrawn, b.withdrawn)];
    final flow = [
      (t.flowOnTheWay, t.flowOnTheWayBody),
      (t.flowAvailable, t.flowAvailableBody),
      (t.flowInProgress, t.flowInProgressBody),
      (t.flowWithdrawn, t.flowWithdrawnBody),
    ];
    (String, PillTone) entryStatus(String s) => switch (s) {
      'pending_payout' => (t.esPending, PillTone.warn),
      'payable' => (t.esPayable, PillTone.ok),
      'paid' => (t.esPaid, PillTone.neutral),
      _ => (s, PillTone.neutral),
    };
    (String, PillTone) payoutStatus(String s) => switch (s) {
      'requested' => (t.psRequested, PillTone.warn),
      'processing' => (t.psProcessing, PillTone.warn),
      'paid' => (t.psPaid, PillTone.ok),
      'declined' => (t.psDeclined, PillTone.bad),
      _ => (s, PillTone.neutral),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SellerPageHead(t.earningsTitle),
        // B7: the withdrawable balance first, in the seller accent. Withdrawing (and the payout accounts: bank / IBAN,
        // Wise, PayPal, Payoneer) stays in the Seller Center on the website — nothing here moves money.
        Container(
          key: const Key('earn.available'),
          padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
          decoration: BoxDecoration(color: k.jade, borderRadius: AppRadius.lg),
          child: Column(
            children: [
              Text(t.eAvailable, style: type.body(size: 13, color: k.jadeInk.withValues(alpha: .85))),
              const SizedBox(height: 4),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  sellerMoney(b.available),
                  style: type.display(size: 32, color: k.jadeInk).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  key: const Key('earn.withdraw'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                    foregroundColor: k.jadeInk,
                    side: BorderSide(color: k.jadeInk.withValues(alpha: .6)),
                  ),
                  onPressed: () => ref.read(openSitePageProvider)('/seller#/earnings'),
                  child: Text(t.withdraw),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        // Rows sized by their content (not a fixed aspect ratio), so long labels and
        // large text settings never overflow a tile.
        for (var r = 0; r < tiles.length; r += 2)
          Padding(
            padding: EdgeInsetsDirectional.only(top: r == 0 ? 0 : AppSpacing.md),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var i = r; i < r + 2; i++) ...[
                    if (i > r) const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: i >= tiles.length
                          ? const SizedBox.shrink()
                          : KPanel(
                              key: Key('earn.$i'),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(tiles[i].$1, style: type.body(size: 12, color: k.muted)),
                                  const SizedBox(height: 4),
                                  FittedBox(
                                    fit: BoxFit.scaleDown,
                                    alignment: AlignmentDirectional.centerStart,
                                    child: Text(sellerMoney(tiles[i].$2), style: type.display(size: 26)),
                                  ),
                                ],
                              ),
                            ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        const SizedBox(height: AppSpacing.lg),
        KPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (i, (title, body)) in flow.indexed)
                Padding(
                  padding: const EdgeInsetsDirectional.symmetric(vertical: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 12,
                        backgroundColor: k.jadeSoft,
                        child: Text(
                          '${i + 1}',
                          style: type.body(size: 12, weight: FontWeight.w700, color: k.jadeText),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(title, style: type.body(size: 14, weight: FontWeight.w600)),
                            Text(body, style: type.body(size: 13, color: k.muted)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        KSectionHead(t.entriesTitle),
        if (e.entries.isEmpty)
          Text(t.historyEmpty, style: type.body(size: 14, color: k.muted))
        else
          KPanel(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel, vertical: 4),
            child: Column(
              children: [
                for (final (i, x) in e.entries.indexed) ...[
                  if (i > 0) Divider(height: 1, color: k.line),
                  _Line(
                    key: Key('entry.$i'),
                    title: x.orderId == null
                        ? x.type
                        : '\u2066#${x.orderId!.length > 8 ? x.orderId!.substring(x.orderId!.length - 8).toUpperCase() : x.orderId!.toUpperCase()}\u2069',
                    when: x.at == null ? '' : date.format(x.at!.toLocal()),
                    amount: sellerMoney(x.net),
                    status: entryStatus(x.status),
                    details: [
                      if (x.type == 'refund') t.historyRefund,
                      '${t.historySales}: ${sellerMoney(x.gross)}',
                      '${t.historyFee}: ${sellerMoney(Money(-x.commission.minor, x.commission.currency))}',
                      '${t.cost}: ${x.cost.minor == 0 ? '—' : sellerMoney(Money(-x.cost.minor, x.cost.currency))}',
                      t.historyNet,
                    ],
                  ),
                ],
              ],
            ),
          ),
        if (e.payouts.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.lg),
          KSectionHead(t.payoutsTitle),
          KPanel(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel, vertical: 4),
            child: Column(
              children: [
                for (final (i, p) in e.payouts.indexed) ...[
                  if (i > 0) Divider(height: 1, color: k.line),
                  _Line(
                    key: Key('payout.$i'),
                    title: t.payoutsTitle,
                    when: p.at == null ? '' : date.format(p.at!.toLocal()),
                    amount: sellerMoney(p.amount),
                    status: payoutStatus(p.status),
                  ),
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: AppSpacing.lg),
        const StatementPanel(),
        const SizedBox(height: AppSpacing.lg),
        Text(t.payoutsOnWeb, style: type.body(size: 13, color: k.muted)),
        const SizedBox(height: AppSpacing.sm),
        KButton(
          key: const Key('earnings.web'),
          label: t.openPayouts,
          variant: KButtonVariant.ghost,
          block: true,
          onPressed: () => ref.read(openSitePageProvider)('/seller#/earnings'),
        ),
      ],
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({super.key, required this.title, required this.when, required this.amount, required this.status, this.details = const []});
  final List<String> details;
  final String title;
  final String when;
  final String amount;
  final (String, PillTone) status;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: type.body(size: 14, weight: FontWeight.w600)),
          if (when.isNotEmpty) Text(when, style: type.body(size: 12, color: k.muted)),
          for (final detail in details) Text(detail, style: type.body(size: 13)),
          Wrap(
            spacing: AppSpacing.sm,
            children: [
              Text(amount, style: type.body(size: 14, weight: FontWeight.w700)),
              KPill(status.$1, tone: status.$2),
            ],
          ),
        ],
      ),
    );
  }
}
