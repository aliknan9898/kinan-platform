// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/money/money.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';

import 'package:kinan_core/core/theme/kinan_tokens.g.dart';

import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import '../domain/product.dart';

/// EU warehouse countries (website `EU_WH`): products shipped from there say "Ships from Europe".
const euWarehouses = {'DE', 'FR', 'ES', 'IT', 'PL', 'CZ', 'NL', 'BE', 'AT', 'HU', 'PT', 'IE', 'SE', 'DK'};

/// The website's product card (`productCard()` in public/shop.html, `.card` in its CSS): square photo on chip with
/// the deal badge and the marigold price tag, then title (2 lines), deal price, stars, shipping note, delivery days,
/// "Ships from …" and the shop (which opens the shop page).
class ProductTile extends ConsumerWidget {
  const ProductTile({super.key, required this.product, this.width});
  final ProductCard product;

  /// Width in a horizontal strip (aisles); null in a grid.
  final double? width;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final prices = ref.watch(displayPricesProvider).value;
    final country = ref.watch(deviceCountryProvider);
    Money show(Money m) => prices == null ? m : prices.show(m);
    final title = product.titleFor(lang);
    final small = type.body(size: 13, color: k.muted);
    final note = country == null
        ? t.priceProductOnly
        : product.deliveredPrice != null
        ? t.priceInclShipping
        : product.shipPending
        ? t.priceCalculatingShipping
        : t.pricePlusShipping;
    final eta = product.eta;
    final shipsFrom = product.shipsFrom;
    final card = KRaised(
      child: Material(
        color: k.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadius.lg,
          side: BorderSide(color: k.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: Key('product.${product.id}'),
          onTap: () => Navigator.of(context).push(CatalogRoutes.product(product.id)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              AspectRatio(
                aspectRatio: 1,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    NetImage(product.imageUrl, label: title, decodeWidth: width ?? 200),
                    if (product.dealPct != null) PositionedDirectional(top: 8, start: 8, child: DealBadge(product.dealPct!)),
                    PositionedDirectional(
                      start: 10,
                      bottom: 10,
                      child: PriceTag(formatMoney(show(product.tagPrice)), key: Key('price.${product.id}')),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(12, 10, 12, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  spacing: 4,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(size: 14, height: 1.35, color: k.ink),
                    ),
                    if (product.taxesIncluded) const DdpBadge(compact: true),
                    if (product.dealPct != null && product.wasPrice != null)
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(
                              text: formatMoney(show(product.wasPrice!)),
                              style: small.copyWith(decoration: TextDecoration.lineThrough),
                            ),
                            const TextSpan(text: ' '),
                            TextSpan(
                              text: t.dealLabel,
                              style: type.body(
                                size: 13,
                                weight: FontWeight.w700,
                                color: k.dark ? KinanDarkTokens.priceSale : KinanLightTokens.priceSale,
                              ),
                            ),
                          ],
                        ),
                      ),
                    if ((product.rating ?? 0) > 0) KStars(rating: product.rating!, count: product.reviews),
                    Text(note, style: small, key: Key('shipnote.${product.id}')),
                    if (country != null && eta != null)
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(text: '🚚 ${t.cardDelivery} '),
                            TextSpan(
                              text: eta.$1 < eta.$2 ? '${eta.$1}–${eta.$2}' : '${eta.$2}',
                              style: TextStyle(color: k.ink, fontWeight: FontWeight.w600),
                            ),
                            TextSpan(text: ' ${t.cardDays}'),
                          ],
                        ),
                        style: small,
                      ),
                    if (shipsFrom != null && (euWarehouses.contains(shipsFrom) || shipsFrom == 'GB'))
                      Text(
                        shipsFrom == 'GB' ? t.shipsFromUk : t.shipsFromEurope,
                        style: type.body(
                          size: 13,
                          weight: FontWeight.w600,
                          color: k.dark ? const Color(0xFF5FD3A3) : const Color(0xFF0F6B47),
                        ),
                      ),
                    if (product.shop != null) _CardShop(shop: product.shop!),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
    return width == null ? card : SizedBox(width: width, child: card);
  }
}

/// `.cardshop`: small shop logo + name; opens the shop page (the rest of the card opens the product).
class _CardShop extends StatelessWidget {
  const _CardShop({required this.shop});
  final ShopRef shop;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final row = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        KShopLogo(name: shop.name, logoUrl: shop.logo, size: ShopLogoSize.small),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            shop.name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: KinanType.of(context).body(size: 13, color: k.muted),
          ),
        ),
      ],
    );
    if (shop.id.isEmpty) return row;
    return Semantics(
      link: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => Navigator.of(context).push(CatalogRoutes.shop(shop.id)),
        child: Padding(padding: const EdgeInsetsDirectional.only(top: 2), child: row),
      ),
    );
  }
}

/// `.dealbadge`: red pill "−N%" on the photo.
class DealBadge extends StatelessWidget {
  const DealBadge(this.pct, {super.key});
  final int pct;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(color: AppColors.deal, borderRadius: BorderRadius.circular(99)),
    child: Text(
      '−$pct%',
      textDirection: TextDirection.ltr,
      style: const TextStyle(fontFamily: KinanFonts.body, fontWeight: FontWeight.w700, fontSize: 12.5, height: 1.3, color: Colors.white),
    ),
  );
}

/// `.grid`: two columns with 10px gaps on phones, columns of at least 200 on wider screens (16px gaps). Rows size to
/// their content like CSS grid rows: each row is as tall as its tallest card.
class ProductGrid extends StatelessWidget {
  const ProductGrid({super.key, required this.products, this.midway});
  final List<ProductCard> products;

  /// One full-width widget after the row that holds the tenth product.
  final Widget? midway;

  @override
  Widget build(BuildContext context) => SliverLayoutBuilder(
    builder: (context, c) {
      final w = c.crossAxisExtent;
      final phone = w <= 520;
      final gap = phone ? 10.0 : 16.0;
      final cols = phone ? 2 : ((w + gap) / (200 + gap)).floor().clamp(2, 6);
      final rows = (products.length / cols).ceil();
      final band = midway == null ? -1 : (10 / cols).ceil().clamp(0, rows);
      return SliverList.builder(
        itemCount: rows + (band < 0 ? 0 : 1),
        itemBuilder: (context, i) {
          if (i == band) return midway;
          return _row(band >= 0 && i > band ? i - 1 : i, cols, gap);
        },
      );
    },
  );

  Widget _row(int r, int cols, double gap) => Padding(
    padding: EdgeInsetsDirectional.only(bottom: gap),
    child: IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < cols; i++) ...[
            if (i > 0) SizedBox(width: gap),
            Expanded(child: r * cols + i < products.length ? ProductTile(product: products[r * cols + i]) : const SizedBox.shrink()),
          ],
        ],
      ),
    ),
  );
}

/// `skeletonGrid()`: eight placeholder cards while the first page loads.
class ProductGridSkeleton extends StatelessWidget {
  const ProductGridSkeleton({super.key, this.count = 8});
  final int count;

  @override
  Widget build(BuildContext context) => SliverGrid(
    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
      crossAxisCount: 2,
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: .78,
    ),
    delegate: SliverChildBuilderDelegate(
      (context, i) => const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          KSkeleton(aspectRatio: 1),
          SizedBox(height: 10),
          FractionallySizedBox(widthFactor: .8, child: KSkeleton(height: 14)),
        ],
      ),
      childCount: count,
    ),
  );
}

/// `.xstrip`: a horizontal row of cards (aisles, deals, recently viewed), about 42% of the width each on phones.
class ProductStrip extends StatelessWidget {
  const ProductStrip({super.key, required this.products});
  final List<ProductCard> products;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      final w = c.maxWidth >= 760 ? 200.0 : (c.maxWidth * .42).clamp(150.0, 260.0);
      return SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsetsDirectional.only(top: 4, bottom: 8),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 12,
            children: [for (final p in products) ProductTile(product: p, width: w)],
          ),
        ),
      );
    },
  );
}
