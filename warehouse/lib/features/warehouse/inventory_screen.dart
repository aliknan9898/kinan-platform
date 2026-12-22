// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/warehouse_async.dart';
import '../../l10n/wh_localizations.dart';
import 'scan_input.dart';
import 'warehouse_data.dart';

/// Inventory: every parcel on the shelves, searchable by tracking number, item, shelf or order. A parcel that came
/// without a match is linked to its order here.
class InventoryScreen extends ConsumerStatefulWidget {
  const InventoryScreen({super.key});
  @override
  ConsumerState<InventoryScreen> createState() => _InventoryScreenState();
}

class _InventoryScreenState extends ConsumerState<InventoryScreen> {
  final _q = TextEditingController();
  String _query = '';
  bool _onlyProblems = false;

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  bool _matches(Parcel p) {
    if (_onlyProblems && !(p.unmatched || p.failed)) return false;
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return true;
    return [p.tracking, p.item, p.location, p.orderId, p.shop].any((x) => x.toLowerCase().contains(q));
  }

  Future<void> _assign(Parcel p, List<WhOrder> orders) async {
    final t = WhLocalizations.of(context);
    final order = await showModalBottomSheet<WhOrder>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.lg, 0, AppSpacing.lg, AppSpacing.sm),
              child: Text(t.linkToOrder, style: KinanType.of(c).h3),
            ),
            if (orders.isEmpty) Padding(padding: const EdgeInsetsDirectional.all(AppSpacing.lg), child: Text(t.noOpenOrders)),
            for (final o in orders)
              ListTile(
                key: Key('assign.${o.id}'),
                minTileHeight: AppSpacing.tapTarget,
                title: Text('\u2066${o.ref}\u2069 · ${o.recipient}'),
                subtitle: Text('${o.destination} · ${t.parcelsOf(o.parcelsReceived, o.parcelsTotal)}'),
                onTap: () => Navigator.of(c).pop(o),
              ),
          ],
        ),
      ),
    );
    if (order == null || !mounted) return;
    try {
      await ref.read(warehouseRepositoryProvider).assign(p.id, order.id);
      ref.invalidate(overviewProvider);
      if (mounted) showWhNote(context, t.linked);
    } catch (e) {
      if (mounted) showWhError(context, ref, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    return whAsync(
      ref.watch(overviewProvider),
      retry: () => ref.invalidate(overviewProvider),
      data: (o) {
        final list = o.inStock.where(_matches).toList();
        return KPage(
          key: const Key('inventory'),
          onRefresh: () async => ref.refresh(overviewProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            TextField(
              key: const Key('inventory.search'),
              controller: _q,
              onChanged: (v) => setState(() => _query = v),
              decoration: InputDecoration(prefixIcon: const Icon(Icons.search), hintText: t.searchInventory),
            ),
            const SizedBox(height: AppSpacing.sm),
            Wrap(
              spacing: AppSpacing.sm,
              children: [
                KChip(label: t.all, selected: !_onlyProblems, onTap: () => setState(() => _onlyProblems = false)),
                KChip(label: t.needsAttention, selected: _onlyProblems, onTap: () => setState(() => _onlyProblems = true)),
              ],
            ),
            const SizedBox(height: AppSpacing.md),
            if (list.isEmpty)
              KEmptyState(title: o.inStock.isEmpty ? t.shelvesEmpty : t.noMatches)
            else
              for (final p in list)
                Padding(
                  padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    key: Key('parcel.${p.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text('\u2066${p.tracking}\u2069', style: type.body(weight: FontWeight.w700)),
                            ),
                            KPill(
                              p.unmatched ? t.unmatched : (p.failed ? t.qcFail : t.onShelf),
                              tone: p.unmatched || p.failed ? PillTone.warn : PillTone.ok,
                            ),
                          ],
                        ),
                        if (p.item.isNotEmpty) Text(p.item, style: type.body(size: 13, color: k.muted)),
                        const SizedBox(height: 4),
                        Text(
                          [
                            '${t.shelf}: ${p.location.isEmpty ? '—' : p.location}',
                            if (p.weightG > 0) '\u2066${p.weightG} g\u2069',
                          ].join(' · '),
                          style: type.body(size: 13),
                        ),
                        if (p.unmatched) ...[
                          const SizedBox(height: AppSpacing.sm),
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: KButton(
                              key: Key('parcel.${p.id}.assign'),
                              label: t.linkToOrder,
                              small: true,
                              variant: KButtonVariant.ghost,
                              onPressed: () => _assign(p, o.orders),
                            ),
                          ),
                        ],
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
