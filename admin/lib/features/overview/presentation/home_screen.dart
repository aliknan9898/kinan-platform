// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_theme.dart';
import '../../../core/admin_ui.dart';
import '../../../core/sections.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../overview_module.dart';

/// D2 Home. With the Overview section: the owner's overview (revenue hero, KPIs, 14-day chart, alerts). Without it
/// (a limited employee): "only the sections you are allowed are shown" and the list of their own sections.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final account = ref.watch(adminAccountProvider).value;
    if (account == null) return const SizedBox.shrink();
    if (!account.sees('overview')) return _LimitedHome(account: account);
    final overview = ref.watch(overviewProvider);
    return switch (overview) {
      AsyncData(:final value) => KPage(
        key: const Key('home.overview'),
        onRefresh: () => ref.refresh(overviewProvider.future),
        children: [_OverviewBody(o: value)],
      ),
      AsyncError(:final error) when isForbidden(error) => NoAccessView(onBack: () => ref.invalidate(overviewProvider)),
      AsyncError(:final error) => ErrorView(error: error, onRetry: () => ref.invalidate(overviewProvider)),
      _ => const LoadingView(),
    };
  }
}

class _OverviewBody extends StatelessWidget {
  const _OverviewBody({required this.o});
  final Overview o;

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    String money(int minor) => adminMoney(minor / 100, o.currency);
    final change = o.changePermille;
    const tabular = [FontFeature.tabularFigures()];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: AppSpacing.md),
        // Hero: revenue of the last 30 days on graphite, the change in a pill (never colour alone: a sign and words).
        Container(
          key: const Key('overview.revenue'),
          padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
          decoration: BoxDecoration(color: k.graphite, borderRadius: AppRadius.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t.revenue30d, style: type.body(size: 14, color: k.onGraphite.withValues(alpha: .85))),
              const SizedBox(height: 6),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  money(o.revenue30dMinor),
                  style: type.display(size: 32, color: k.onGraphite).copyWith(fontFeatures: tabular),
                ),
              ),
              if (change != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Container(
                  key: const Key('overview.change'),
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: change >= 0 ? KinanLightTokens.primary : KinanLightTokens.dangerFill,
                    borderRadius: AppRadius.pill,
                  ),
                  child: Text(
                    t.changeVsPrevious('\u2066${change >= 0 ? '+' : '−'}${(change.abs() / 10).toStringAsFixed(1)}%\u2069'),
                    style: type.body(size: 13, weight: FontWeight.w600, color: Colors.white).copyWith(fontFeatures: tabular),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Row(
          children: [
            Expanded(
              child: _Kpi(key: const Key('overview.active'), label: t.activeOrders, value: '${o.activeOrders}'),
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: _Kpi(key: const Key('overview.orders30d'), label: t.orders30d, value: '${o.orders30d}'),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.sm),
        Row(
          children: [
            Expanded(
              child: _Kpi(label: t.pendingProducts, value: '${o.listingsPending}'),
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: _Kpi(label: t.activeSellers, value: '${o.activeSellers}'),
            ),
          ],
        ),
        if (o.daily.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.md),
          KPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(t.dailyRevenue, style: type.h3),
                const SizedBox(height: AppSpacing.md),
                Semantics(
                  label: t.dailyRevenueSummary(money(o.daily.fold(0, (a, d) => a + d.revenueMinor)), o.daily.length),
                  child: ExcludeSemantics(
                    child: SizedBox(
                      key: const Key('overview.chart'),
                      height: 140,
                      child: CustomPaint(
                        painter: _LineChart(o.daily.map((d) => d.revenueMinor).toList(), k.jade, k.line),
                        size: Size.infinite,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  textDirection: TextDirection.ltr, // time runs left to right, as on the website's chart
                  children: [
                    Flexible(
                      child: Text(
                        o.daily.first.day,
                        overflow: TextOverflow.ellipsis,
                        style: type.body(size: 12, color: k.muted).copyWith(fontFeatures: tabular),
                      ),
                    ),
                    Flexible(
                      child: Text(
                        o.daily.last.day,
                        overflow: TextOverflow.ellipsis,
                        style: type.body(size: 12, color: k.muted).copyWith(fontFeatures: tabular),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        KPanel(
          key: const Key('overview.alerts'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text(t.needsAttention, style: type.h3)),
                  if (o.alertsTotal > 0) KPill('${o.alertsTotal}', tone: PillTone.warn),
                ],
              ),
              if (o.alerts.isEmpty)
                Padding(
                  padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
                  child: Text(t.nothingNeedsAttention, style: type.body(size: 14, color: k.muted)),
                ),
              // Server text, shown as plain text (never markup).
              for (final a in o.alerts.take(8))
                Container(
                  constraints: const BoxConstraints(minHeight: KinanTouch.min),
                  padding: const EdgeInsetsDirectional.symmetric(vertical: 10),
                  decoration: BoxDecoration(
                    border: BorderDirectional(top: BorderSide(color: k.line)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.warning_amber_rounded, size: 18, color: k.marigoldText),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(child: Text(a.text, style: type.body(size: 14))),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({super.key, required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final type = KinanType.of(context);
    return KPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: type.body(size: 13, color: context.k.muted)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Text(value, style: type.display(size: 26).copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
          ),
        ],
      ),
    );
  }
}

/// A plain line chart of the daily revenue (left = oldest).
class _LineChart extends CustomPainter {
  _LineChart(this.values, this.color, this.grid);
  final List<int> values;
  final Color color;
  final Color grid;

  @override
  void paint(Canvas canvas, Size size) {
    final gridPaint = Paint()
      ..color = grid
      ..strokeWidth = 1;
    for (var i = 0; i <= 3; i++) {
      final y = size.height * i / 3;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }
    if (values.length < 2) return;
    final top = values.reduce((a, b) => a > b ? a : b);
    final max = top <= 0 ? 1 : top;
    final step = size.width / (values.length - 1);
    final points = [for (var i = 0; i < values.length; i++) Offset(i * step, size.height - (values[i] / max) * (size.height - 8) - 4)];
    final path = Path()..moveTo(points.first.dx, points.first.dy);
    for (final p in points.skip(1)) {
      path.lineTo(p.dx, p.dy);
    }
    final fill = Path.from(path)
      ..lineTo(points.last.dx, size.height)
      ..lineTo(points.first.dx, size.height)
      ..close();
    canvas.drawPath(fill, Paint()..color = color.withValues(alpha: .12));
    canvas.drawPath(
      path,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.drawCircle(points.last, 4, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_LineChart old) => old.values != values || old.color != color;
}

/// The board's "limited access" home: a marigold note and the employee's own sections with their level.
class _LimitedHome extends StatelessWidget {
  const _LimitedHome({required this.account});
  final AdminAccount account;

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final mine = adminSections.where((s) => account.sees(s.id)).toList();
    return KPage(
      key: const Key('home.limited'),
      children: [
        const SizedBox(height: AppSpacing.md),
        Container(
          padding: const EdgeInsetsDirectional.all(AppSpacing.md),
          decoration: BoxDecoration(color: k.marigoldSoft, borderRadius: AppRadius.md),
          child: Row(
            children: [
              Icon(Icons.verified_user_outlined, size: 20, color: k.marigoldText),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(t.limitedNote, style: type.body(size: 14, color: k.marigoldText)),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Text(t.mySections, style: type.h2),
        const SizedBox(height: AppSpacing.sm),
        if (mine.isEmpty)
          KEmptyState(key: const Key('home.noSections'), title: t.noSectionsYet, message: t.askOwner)
        else
          for (final s in mine)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.sm),
              child: KPanel(
                key: Key('home.section.${s.id}'),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(sectionLabel(t, s.id), style: type.body(weight: FontWeight.w600)),
                    ),
                    if (s.money) ...[MoneyBadge(), const SizedBox(width: 6)],
                    LevelPill(account.levelFor(s.id)),
                  ],
                ),
              ),
            ),
      ],
    );
  }
}
