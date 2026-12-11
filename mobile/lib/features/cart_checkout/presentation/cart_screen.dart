// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/money/money.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';
import '../../catalog/domain/product.dart';
import '../domain/cart_line.dart';
import 'cart_controller.dart';
import 'checkout_screen.dart';

/// The cart works for guests (kept on this phone) and customers (synced to the account). Prices come from the live
/// catalogue in the display currency; the order total itself is always the backend's, at checkout.
class CartScreen extends ConsumerWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final cart = ref.watch(cartControllerProvider);
    final Widget body;
    if (cart.loading) {
      body = const LoadingView();
    } else if (cart.lines.isEmpty) {
      body = MessageView(
        key: const Key('cart.empty'),
        icon: Icons.shopping_bag_outlined,
        message: t.cartEmpty,
        actionLabel: t.cartStartShopping,
        onAction: () => ref.read(shellTabProvider.notifier).show(ShellTab.home),
      );
    } else {
      body = _CartBody(lines: cart.lines, syncPending: cart.syncPending);
    }
    return Scaffold(
      appBar: AppBar(title: Text(t.cartTitle)),
      body: body,
    );
  }
}

class _CartBody extends ConsumerWidget {
  const _CartBody({required this.lines, required this.syncPending});
  final List<CartLine> lines;
  final bool syncPending;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final prices = ref.watch(displayPricesProvider).value;
    Money? subtotal;
    var complete = true;
    for (final l in lines) {
      final v = _variantOf(ref.watch(productDetailProvider(l.listingId)).value, l.mpSkuId);
      if (v == null || prices == null) {
        complete = false;
        continue;
      }
      final lineTotal = prices.show(v.price).times(l.qty);
      if (subtotal != null && subtotal.currency != lineTotal.currency) {
        complete = false;
        continue;
      }
      subtotal = subtotal == null ? lineTotal : subtotal + lineTotal;
    }
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
            children: [
              if (syncPending) ...[
                Text(t.cartSyncPending, style: Theme.of(context).textTheme.bodySmall),
                const SizedBox(height: AppSpacing.md),
              ],
              for (final l in lines) ...[_CartLineTile(line: l), const SizedBox(height: AppSpacing.md)],
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Container(
            padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(top: BorderSide(color: AppColors.border)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(t.cartSubtotal, style: Theme.of(context).textTheme.titleMedium)),
                    if (subtotal != null && complete) PriceText(subtotal),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Row(
                  children: [
                    const DdpBadge(compact: true),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(child: Text(t.cartSubtotalNote, style: Theme.of(context).textTheme.bodySmall)),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                FilledButton(
                  key: const Key('cart.checkout'),
                  onPressed: () => Navigator.of(context).push(CheckoutScreen.route()),
                  child: Text(t.cartCheckout),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

ProductVariant? _variantOf(ProductDetail? p, String variantId) {
  if (p == null) return null;
  for (final v in p.variants) {
    if (v.id == variantId) return v;
  }
  return null;
}

class _CartLineTile extends ConsumerWidget {
  const _CartLineTile({required this.line});
  final CartLine line;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final product = ref.watch(productDetailProvider(line.listingId)).value;
    final prices = ref.watch(displayPricesProvider).value;
    final v = _variantOf(product, line.mpSkuId);
    final title = product == null
        ? line.title
        : (lang == 'ar' && (product.titleAr ?? '').isNotEmpty ? product.titleAr! : product.title);
    final image = v?.imageUrl ?? (product == null || product.images.isEmpty ? null : product.images.first);
    final controller = ref.read(cartControllerProvider.notifier);
    return Card(
      key: Key('cart.line.${line.key}'),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(AppSpacing.md),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: AppRadius.control,
              child: SizedBox.square(dimension: 80, child: NetImage(image, label: title)),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleSmall),
                  if (v != null && v.label.isNotEmpty) Text(v.label, style: Theme.of(context).textTheme.bodySmall),
                  if (v != null && !v.inStock)
                    Text(t.productOutOfStock, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: AppColors.error)),
                  if (v != null && prices != null) ...[const SizedBox(height: AppSpacing.xs), PriceText(prices.show(v.price).times(line.qty))],
                  const SizedBox(height: AppSpacing.sm),
                  Row(
                    children: [
                      QuantityStepper(
                        value: line.qty,
                        max: CartLine.maxQty,
                        onChanged: (q) => controller.setQty(line.key, q),
                      ),
                      const Spacer(),
                      IconButton(
                        key: Key('cart.remove.${line.key}'),
                        tooltip: t.cartRemove,
                        icon: const Icon(Icons.delete_outline),
                        onPressed: () => controller.remove(line.key),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
