// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../catalog_module.dart';
import '../domain/product.dart';
import 'product_screen.dart';

/// Catalogue card: image, title in the app language, DDP price in the display currency.
class ProductTile extends ConsumerWidget {
  const ProductTile({super.key, required this.product});
  final ProductCard product;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lang = Localizations.localeOf(context).languageCode;
    final prices = ref.watch(displayPricesProvider).value;
    final price = prices == null ? product.price : prices.show(product.price);
    final was = product.wasPrice == null ? null : (prices == null ? product.wasPrice : prices.show(product.wasPrice!));
    final title = product.titleFor(lang);
    return Card(
      child: InkWell(
        key: Key('product.${product.id}'),
        onTap: () => Navigator.of(context).push(ProductScreen.route(product.id)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AspectRatio(aspectRatio: 1, child: NetImage(product.imageUrl, label: title)),
            Padding(
              padding: const EdgeInsetsDirectional.all(AppSpacing.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleSmall),
                  const SizedBox(height: AppSpacing.xs),
                  PriceText(price, was: was),
                  const SizedBox(height: AppSpacing.sm),
                  const DdpBadge(compact: true),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Responsive grid of products: 2 columns on phones, more on tablets.
class ProductGrid extends StatelessWidget {
  const ProductGrid({super.key, required this.products});
  final List<ProductCard> products;

  @override
  Widget build(BuildContext context) => SliverPadding(
    padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
    sliver: SliverGrid(
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 240,
        mainAxisSpacing: AppSpacing.md,
        crossAxisSpacing: AppSpacing.md,
        childAspectRatio: 0.55,
      ),
      delegate: SliverChildBuilderDelegate((context, i) => ProductTile(product: products[i]), childCount: products.length),
    ),
  );
}
