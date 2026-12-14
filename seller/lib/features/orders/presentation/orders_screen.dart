// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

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
import 'order_card.dart';

/// Website `orders()`: open orders, the cancelled ones folded away, paging, and the buyer-privacy note.
class SellerOrdersScreen extends ConsumerStatefulWidget {
  const SellerOrdersScreen({super.key});

  @override
  ConsumerState<SellerOrdersScreen> createState() => _SellerOrdersScreenState();
}

class _SellerOrdersScreenState extends ConsumerState<SellerOrdersScreen> {
  int _page = 1;

  Future<void> _run(Future<String> Function() action) async {
    try {
      final done = await action();
      if (mounted) showKToast(context, done);
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    }
    ref.invalidate(sellerOrdersProvider(_page));
  }

  Future<void> _hide(String id) {
    final t = SellerLocalizations.of(context);
    return _run(() async {
      await ref.read(sellerOrdersRepositoryProvider).hide(id);
      return t.removedFromList;
    });
  }

  Future<void> _hideAll() async {
    final t = SellerLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(t.removeAllCancelledConfirm),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t.cancel)),
          TextButton(key: const Key('orders.removeAll.confirm'), onPressed: () => Navigator.pop(c, true), child: Text(t.removeFromList)),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    await _run(() async => t.removedCount(await ref.read(sellerOrdersRepositoryProvider).hideCancelled()));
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
                        for (final o in cancelled) SellerOrderCard(order: o, onRemove: () => _hide(o.id)),
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: Padding(
                            padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
                            child: KButton(
                              key: const Key('orders.removeAll'),
                              label: t.removeAllCancelled,
                              small: true,
                              variant: KButtonVariant.ghost,
                              onPressed: _hideAll,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
            SellerPager(page: page.page, pages: page.pages, onPage: (p) => setState(() => _page = p)),
          ],
        );
      },
    );
  }
}
