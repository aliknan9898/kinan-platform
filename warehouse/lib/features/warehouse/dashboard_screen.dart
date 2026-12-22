// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/warehouse_async.dart';
import '../../core/warehouse_theme.dart';
import '../../l10n/wh_localizations.dart';
import '../../routing/warehouse_shell.dart';
import 'warehouse_data.dart';

/// Today's work at a glance: what is coming, what is on the shelves, what can leave, and the last shipments.
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = WhLocalizations.of(context);
    return whAsync(
      ref.watch(overviewProvider),
      retry: () => ref.invalidate(overviewProvider),
      data: (o) {
        final tiles = <(String, int, IconData, WhTab, bool)>[
          (t.countExpected, o.count('expected'), Icons.local_shipping_outlined, WhTab.receive, false),
          (t.countInStock, o.count('in_stock'), Icons.inventory_2_outlined, WhTab.inventory, false),
          (t.countReady, o.count('ready_orders'), Icons.outbox_outlined, WhTab.dispatch, false),
          (t.countUnmatched, o.count('unmatched'), Icons.help_outline, WhTab.inventory, true),
          (t.countQcFailed, o.count('qc_failed'), Icons.report_gmailerrorred_outlined, WhTab.inventory, true),
        ];
        return KPage(
          key: const Key('dashboard'),
          onRefresh: () async => ref.refresh(overviewProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            LayoutBuilder(
              builder: (context, c) {
                final cols = c.maxWidth > 600 ? 3 : 2;
                final w = (c.maxWidth - AppSpacing.md * (cols - 1)) / cols;
                return Wrap(
                  spacing: AppSpacing.md,
                  runSpacing: AppSpacing.md,
                  children: [
                    for (final (i, x) in tiles.indexed)
                      SizedBox(
                        width: w,
                        child: _CountTile(
                          key: Key('count.$i'),
                          label: x.$1,
                          value: x.$2,
                          icon: x.$3,
                          alert: x.$5 && x.$2 > 0,
                          onTap: () => ref.read(whTabProvider.notifier).show(x.$4),
                        ),
                      ),
                  ],
                );
              },
            ),
            const SizedBox(height: AppSpacing.xl),
            KSectionHead(t.recentShipments),
            if (o.shipments.isEmpty)
              KEmptyState(title: t.noShipments)
            else
              for (final s in o.shipments.take(10))
                Padding(
                  padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    child: Row(
                      children: [
                        Icon(Icons.flight_takeoff, color: context.k.amber),
                        const SizedBox(width: AppSpacing.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${s.carrier} · \u2066${s.tracking}\u2069', style: KinanType.of(context).body(weight: FontWeight.w600)),
                              Text(s.destination, style: KinanType.of(context).body(size: 13, color: context.k.muted)),
                            ],
                          ),
                        ),
                        if (s.status.isNotEmpty)
                          KPill(
                            s.status == 'delivered' ? t.delivered : t.shipped,
                            tone: s.status == 'delivered' ? PillTone.ok : PillTone.neutral,
                          ),
                      ],
                    ),
                  ),
                ),
          ],
        );
      },
    );
  }
}

class _CountTile extends StatelessWidget {
  const _CountTile({super.key, required this.label, required this.value, required this.icon, required this.alert, required this.onTap});
  final String label;
  final int value;
  final IconData icon;
  final bool alert;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final type = KinanType.of(context);
    return KPanel(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: alert ? k.bad : k.amber),
          const SizedBox(height: AppSpacing.sm),
          Text(
            '$value',
            style: type.display(size: 28, color: alert ? k.bad : k.ink).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
          ),
          Text(label, style: type.body(size: 13, color: k.muted), maxLines: 2),
        ],
      ),
    );
  }
}
