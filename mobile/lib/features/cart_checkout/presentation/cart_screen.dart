// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/money/money.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../catalog/catalog_module.dart';
import '../../catalog/domain/product.dart';
import '../cart_module.dart';
import '../domain/cart_line.dart';
import '../domain/delivery_estimate.dart';
import 'checkout_screen.dart';

/// Shipping for the whole cart to the chosen country, in the display currency (`/api/v1/checkout/estimate-shipping`).
final cartEstimateProvider = FutureProvider.autoDispose<DeliveryEstimate?>((ref) async {
  final country = ref.watch(deviceCountryProvider);
  final lines = ref.watch(cartControllerProvider.select((c) => c.lines));
  if (country == null || lines.isEmpty) return null;
  final currency = ref.watch(chosenCurrencyProvider);
  return ref.watch(deliveryEstimateRepositoryProvider).estimate(lines, countryCode: country, currency: currency);
});

/// Lines that cannot go to the chosen country, with the reason (`POST /api/cart/check`). Checkout waits for them.
final cartBlocksProvider = FutureProvider.autoDispose<Map<String, LineBlock>>((ref) async {
  final country = ref.watch(deviceCountryProvider);
  final lines = ref.watch(cartControllerProvider.select((c) => c.lines));
  if (country == null || lines.isEmpty) return const {};
  try {
    return await ref.watch(deliveryEstimateRepositoryProvider).blockedLines(lines, countryCode: country);
  } catch (_) {
    return const {}; // the backend checks again at checkout
  }
});

/// The website's cart (`cart()` in public/shop.html). Works for guests (kept on this phone) and customers (synced to
/// the account). Prices are the live catalogue's; the order total itself is always the backend's, at checkout.
class CartScreen extends ConsumerWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final cart = ref.watch(cartControllerProvider);
    return StorePage(
      child: cart.loading
          ? const LoadingView()
          : cart.lines.isEmpty
          ? KEmptyState(
              key: const Key('cart.empty'),
              art: KArt.cart,
              title: t.cartEmptyTitle,
              message: t.cartEmptyBody,
              action: KButton(label: t.cartBrowse, onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.shop)),
            )
          : RefreshIndicator(
              onRefresh: () async {
                for (final l in cart.lines) {
                  ref.invalidate(productDetailProvider(l.listingId));
                }
                ref
                  ..invalidate(cartEstimateProvider)
                  ..invalidate(cartBlocksProvider);
              },
              child: _CartBody(lines: cart.lines, syncPending: cart.syncPending, count: cart.itemCount),
            ),
    );
  }
}

ProductVariant? _variantOf(ProductDetail? p, String variantId) => p?.variants.where((v) => v.id == variantId).firstOrNull;

String _reason(AppLocalizations t, LineBlock b) => switch (b) {
  LineBlock.unavailable => t.whyUnavailable,
  LineBlock.overLimit => t.whyOverLimit,
  LineBlock.pendingVerification => t.whyPendingVerification,
  LineBlock.outOfStock => t.whyOutOfStock,
  LineBlock.marketNotOpen => t.whyMarketNotOpen,
  LineBlock.notAvailable => t.whyNotAvailable,
  LineBlock.variantNotFound => t.whyVariantNotFound,
};

class _CartBody extends ConsumerWidget {
  const _CartBody({required this.lines, required this.syncPending, required this.count});
  final List<CartLine> lines;
  final bool syncPending;
  final int count;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final prices = ref.watch(displayPricesProvider).value;
    final country = ref.watch(deviceCountryProvider);
    final countryName =
        (ref.watch(storeConfigProvider).value?.countries ?? const <Country>[]).where((c) => c.code == country).firstOrNull?.nameFor(lang) ??
        country;
    final blocks = ref.watch(cartBlocksProvider).value ?? const <String, LineBlock>{};
    final estimate = ref.watch(cartEstimateProvider);

    // Subtotal in the display currency, once every line's live price is known.
    Money? subtotal;
    var complete = prices != null;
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
    final blocked = lines.any((l) => blocks.containsKey(l.key));
    final e = blocked ? null : estimate.value;
    final fee = e?.displayFee;
    final total = !complete || subtotal == null
        ? null
        : fee != null && fee.currency == subtotal.currency
        ? subtotal + fee
        : subtotal;

    Widget row(String label, Widget value, {bool strong = false}) => Padding(
      padding: const EdgeInsetsDirectional.only(top: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Text(label, style: strong ? type.body(size: 18, weight: FontWeight.w700) : type.body()),
          ),
          DefaultTextStyle.merge(
            style: strong ? type.body(size: 18, weight: FontWeight.w700) : type.body(),
            child: value,
          ),
        ],
      ),
    );

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.xxl),
      children: [
        // .pagehead
        Padding(
          padding: const EdgeInsetsDirectional.only(top: 22, bottom: 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(child: Text(t.cartTitle, style: type.h1)),
              Text(
                t.cartItems(count),
                key: const Key('cart.count'),
                style: type.body(color: k.muted),
              ),
            ],
          ),
        ),
        if (syncPending) ...[Text(t.cartSyncPending, style: type.body(size: 13, color: k.muted)), const SizedBox(height: 12)],
        KPanel(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel),
          child: Column(
            children: [
              for (var i = 0; i < lines.length; i++)
                _CartLineTile(line: lines[i], block: blocks[lines[i].key], last: i == lines.length - 1),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // aside.panel.sum
        KPanel(
          key: const Key('cart.summary'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              row(t.cartSubtotal, Text(subtotal != null && complete ? formatMoney(subtotal) : '…', key: const Key('cart.subtotal'))),
              row(
                country == null ? t.cartShippingLabel : t.cartShippingTo(countryName ?? country),
                Text(
                  country == null
                      ? t.cartAtCheckout
                      : blocked
                      ? '—'
                      : switch (estimate) {
                          AsyncData(value: final x?) => x.displayFee.minor == 0 ? t.cartShippingIncluded : formatMoney(x.displayFee),
                          AsyncError() => t.cartAtCheckout,
                          _ => '…',
                        },
                  key: const Key('cart.shipping'),
                ),
              ),
              const SizedBox(height: 8),
              Divider(height: 1, color: k.line),
              row(
                t.cartTotal,
                Text(
                  total == null ? '…' : '${formatMoney(total)}${country == null || e == null ? ' ${t.cartPlusShipping}' : ''}',
                  key: const Key('cart.total'),
                ),
                strong: true,
              ),
              if (e != null && (e.ddp || e.taxesIncluded)) const Padding(padding: EdgeInsetsDirectional.only(top: 10), child: DdpNote()),
              if (e != null && e.groups.isNotEmpty) _DeliveryGroups(estimate: e, lines: lines),
              if (blocked)
                Container(
                  key: const Key('cart.blocked'),
                  margin: const EdgeInsetsDirectional.only(top: 12),
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(color: Color.alphaBlend(k.bad.withValues(alpha: .08), k.surface), borderRadius: AppRadius.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: 8,
                    children: [
                      Semantics(liveRegion: true, child: Text(t.cartBlocked(countryName ?? ''), style: type.body(size: 14))),
                      KButton(
                        label: t.changeCountry,
                        small: true,
                        variant: KButtonVariant.ghost,
                        onPressed: () => showCountrySelector(context),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 12),
              KButton(
                key: const Key('cart.checkout'),
                label: t.cartCheckout,
                block: true,
                onPressed: blocked ? null : () => Navigator.of(context).push(CheckoutScreen.route()),
              ),
              const SizedBox(height: 8),
              KButton(
                label: t.cartKeepShopping,
                block: true,
                variant: KButtonVariant.ghost,
                onPressed: () => ref.read(shellTabProvider.notifier).show(ShellTab.shop),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// "Delivery estimates": which lines travel in the hub-checked parcel and which straight from the supplier.
class _DeliveryGroups extends ConsumerWidget {
  const _DeliveryGroups({required this.estimate, required this.lines});
  final DeliveryEstimate estimate;
  final List<CartLine> lines;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    String titleOf(CartLine l) {
      final p = ref.watch(productDetailProvider(l.listingId)).value;
      final title = p == null ? l.title : (lang == 'ar' && (p.titleAr ?? '').isNotEmpty ? p.titleAr! : p.title);
      final label = _variantOf(p, l.mpSkuId)?.label ?? '';
      return label.isEmpty ? title : '$title ($label)';
    }

    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 12),
      child: Column(
        key: const Key('cart.delivery'),
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Text(t.cartDeliveryEstimates, style: type.body(size: 13, weight: FontWeight.w700)),
          for (final g in estimate.groups)
            Text.rich(
              TextSpan(
                children: [
                  TextSpan(
                    text:
                        '${g.direct ? t.cartDirectDelivery : t.cartWarehouseDelivery} · '
                        '${g.minDays != null && g.maxDays != null ? t.daysRange(g.minDays == g.maxDays ? '${g.maxDays}' : '${g.minDays}–${g.maxDays}') : t.cartDeliveryUnknown}\n',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  TextSpan(
                    text: [
                      for (final i in g.lineIndexes)
                        if (i >= 0 && i < lines.length) titleOf(lines[i]),
                    ].join(' · '),
                    style: TextStyle(color: k.muted),
                  ),
                ],
              ),
              style: type.body(size: 13),
            ),
        ],
      ),
    );
  }
}

/// `.line`: 72px photo, title (→ product page), option, "Ships separately", the reason it can't ship, quantity +
/// Remove, and the line price.
class _CartLineTile extends ConsumerWidget {
  const _CartLineTile({required this.line, required this.block, required this.last});
  final CartLine line;
  final LineBlock? block;
  final bool last;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final product = ref.watch(productDetailProvider(line.listingId)).value;
    final prices = ref.watch(displayPricesProvider).value;
    final v = _variantOf(product, line.mpSkuId);
    final title = product == null ? line.title : (lang == 'ar' && (product.titleAr ?? '').isNotEmpty ? product.titleAr! : product.title);
    final image = v?.imageUrl ?? (product == null || product.images.isEmpty ? null : product.images.first);
    final controller = ref.read(cartControllerProvider.notifier);
    final maxQty = v?.stock != null && v!.stock! > 0 ? v.stock!.clamp(1, CartLine.maxQty) : CartLine.maxQty;
    return Container(
      key: Key('cart.line.${line.key}'),
      padding: const EdgeInsetsDirectional.symmetric(vertical: 12),
      decoration: BoxDecoration(
        border: last ? null : Border(bottom: BorderSide(color: k.line)),
      ),
      child: Row(
        spacing: 12,
        children: [
          ClipRRect(
            borderRadius: AppRadius.md,
            child: SizedBox.square(dimension: 72, child: NetImage(image, label: title, decodeWidth: 72)),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 4,
              children: [
                InkWell(
                  onTap: () => Navigator.of(context).push(CatalogRoutes.product(line.listingId)),
                  child: Text(
                    title,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: type.body(weight: FontWeight.w600),
                  ),
                ),
                if (v != null && v.label.isNotEmpty) Text(v.label, style: type.body(size: 14, color: k.muted)),
                if (product?.fulfillment == 'direct') KPill(t.cartShipsSeparately),
                if (block != null)
                  Text(
                    _reason(t, block!),
                    style: type.body(size: 13, weight: FontWeight.w600, color: k.bad),
                  )
                else if (v != null && !v.inStock)
                  Text(
                    t.whyOutOfStock,
                    style: type.body(size: 13, weight: FontWeight.w600, color: k.bad),
                  ),
                Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    QuantityStepper(
                      value: line.qty,
                      max: maxQty,
                      onChanged: (q) {
                        HapticFeedback.selectionClick();
                        controller.setQty(line.key, q);
                      },
                    ),
                    KButton(
                      key: Key('cart.remove.${line.key}'),
                      label: t.cartRemove,
                      small: true,
                      variant: KButtonVariant.ghost,
                      onPressed: () => controller.remove(line.key),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Text(
            v != null && prices != null ? formatMoney(prices.show(v.price).times(line.qty)) : '',
            style: type.body(weight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}
