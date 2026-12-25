// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../orders_module.dart';

/// Website `orders()`: open orders, the cancelled ones folded away, paging, and the buyer-privacy note.
class SellerOrdersScreen extends ConsumerStatefulWidget {
  const SellerOrdersScreen({super.key});

  @override
  ConsumerState<SellerOrdersScreen> createState() => _SellerOrdersScreenState();
}

class _SellerOrdersScreenState extends ConsumerState<SellerOrdersScreen> {
  int _page = 1;
  final Set<String> _selected = {};
  bool _hiding = false;

  Future<void> _run(Future<String> Function() action) async {
    try {
      if (_hiding) return;
      setState(() => _hiding = true);
      final done = await action();
      if (mounted) showKToast(context, done);
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    }
    if (!mounted) return;
    setState(() {
      _selected.clear();
      _hiding = false;
    });
    ref.invalidate(sellerOrdersProvider(_page));
  }

  Future<void> _hide(String id) {
    final t = SellerLocalizations.of(context);
    return _run(() async {
      await ref.read(sellerOrdersRepositoryProvider).hide(id);
      return t.removedFromList;
    });
  }

  Future<void> _hideAll([List<String>? ids]) async {
    final t = SellerLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(ids == null ? t.removeAllCancelledConfirm : '${t.hideSelected} (${ids.length})'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: KActionLabel(t.cancel)),
          TextButton(
            key: const Key('orders.removeAll.confirm'),
            onPressed: () => Navigator.pop(c, true),
            child: KActionLabel(t.removeFromList),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    await _run(
      () async => t.removedCount(
        await (ids == null
            ? ref.read(sellerOrdersRepositoryProvider).hideCancelled()
            : ref.read(sellerOrdersRepositoryProvider).hideSelected(ids)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final data = ref.watch(sellerOrdersProvider(_page));
    return data.when(
      loading: () => const LoadingView(),
      error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(sellerOrdersProvider(_page))),
      data: (page) {
        final active = page.items.where((o) => !o.cancelled).toList();
        final cancelled = page.items.where((o) => o.cancelled).toList();
        final ids = cancelled.map((o) => o.id).toList();
        final picked = ids.where(_selected.contains).toList();
        Widget list(List<Widget> rows) => KPanel(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel, vertical: 4),
          child: Column(
            children: [
              for (final (i, r) in rows.indexed) ...[if (i > 0) Divider(height: 1, color: k.line), r],
            ],
          ),
        );
        return KPage(
          onRefresh: () => ref.refresh(sellerOrdersProvider(_page).future),
          children: [
            SellerPageHead(t.ordersTitle, subtitle: t.ordersPrivacy),
            if (active.isEmpty)
              KEmptyState(
                key: const Key('orders.empty'),
                art: KArt.neworder,
                title: cancelled.isEmpty ? t.ordersEmpty : t.noOpenOrders,
                message: t.ordersEmptyBody,
              )
            else
              list([for (final o in active) SellerOrderCard(order: o)]),
            if (cancelled.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.md),
              KPanel(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel),
                child: Theme(
                  data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                  // Own transparent Material: the tile's ink shows above the panel's background.
                  child: Material(
                    type: MaterialType.transparency,
                    child: ExpansionTile(
                      key: const Key('orders.cancelled'),
                      tilePadding: EdgeInsetsDirectional.zero,
                      title: Text.rich(
                        TextSpan(
                          text: t.cancelledOrders,
                          children: [
                            TextSpan(
                              text: ' (${cancelled.length})',
                              style: type.body(color: k.muted),
                            ),
                          ],
                        ),
                        style: type.body(weight: FontWeight.w700),
                      ),
                      children: [
                        Wrap(
                          children: [
                            TextButton(
                              key: const Key('orders.select'),
                              onPressed: _hiding
                                  ? null
                                  : () => setState(() {
                                      _selected.clear();
                                      if (picked.length < ids.length) _selected.addAll(ids);
                                    }),
                              child: KActionLabel(t.pickPage),
                            ),
                            if (picked.isNotEmpty)
                              TextButton(
                                key: const Key('orders.selected'),
                                onPressed: _hiding ? null : () => _hideAll(picked),
                                child: KActionLabel('${t.removeFromList} (${picked.length})'),
                              ),
                          ],
                        ),
                        for (final o in cancelled) ...[
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: Checkbox(
                              semanticLabel: o.id,
                              value: _selected.contains(o.id),
                              onChanged: _hiding
                                  ? null
                                  : (yes) => setState(() {
                                      if (yes == true) {
                                        _selected.add(o.id);
                                      } else {
                                        _selected.remove(o.id);
                                      }
                                    }),
                            ),
                          ),
                          SellerOrderCard(order: o, onRemove: () => _hide(o.id)),
                        ],
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: Padding(
                            padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
                            child: KButton(
                              key: const Key('orders.removeAll'),
                              label: t.removeAllCancelled,
                              small: true,
                              variant: KButtonVariant.ghost,
                              onPressed: _hiding ? null : () => _hideAll(),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
            SellerPager(
              page: page.page,
              pages: page.pages,
              onPage: (p) => setState(() {
                _selected.clear();
                _page = p;
              }),
            ),
          ],
        );
      },
    );
  }
}
