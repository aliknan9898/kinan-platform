// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/shell_tab.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../cart_checkout/cart_module.dart';
import '../../cart_checkout/domain/cart_line.dart';
import '../../cart_checkout/domain/delivery_estimate.dart';
import '../catalog_module.dart';
import '../domain/product.dart';

/// Delivery estimate for one unit of a variant to the device's country (public endpoint, guests included).
final productDeliveryProvider = FutureProvider.autoDispose.family<DeliveryEstimate?, (String, String)>((ref, key) async {
  final country = ref.watch(deviceCountryProvider);
  if (country == null) return null;
  final line = CartLine(listingId: key.$1, mpSkuId: key.$2, qty: 1);
  return ref.watch(deliveryEstimateRepositoryProvider).estimate([line], countryCode: country);
});

/// Product page: images, variants, DDP price, delivery window, add to cart. Works signed out.
class ProductScreen extends ConsumerWidget {
  const ProductScreen({super.key, required this.listingId});
  final String listingId;

  static Route<void> route(String listingId) => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/product'),
    builder: (_) => ProductScreen(listingId: listingId),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final product = ref.watch(productDetailProvider(listingId));
    return Scaffold(
      appBar: AppBar(),
      body: product.when(
        loading: () => const LoadingView(),
        error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(productDetailProvider(listingId))),
        data: (p) => _ProductBody(product: p),
      ),
    );
  }
}

class _ProductBody extends ConsumerStatefulWidget {
  const _ProductBody({required this.product});
  final ProductDetail product;

  @override
  ConsumerState<_ProductBody> createState() => _ProductBodyState();
}

class _ProductBodyState extends ConsumerState<_ProductBody> {
  late String? _variantId = _firstInStock()?.id;
  int _qty = 1;
  int _image = 0;

  ProductDetail get p => widget.product;

  ProductVariant? _firstInStock() {
    for (final v in p.variants) {
      if (v.inStock) return v;
    }
    return p.variants.isEmpty ? null : p.variants.first;
  }

  ProductVariant? get _variant {
    for (final v in p.variants) {
      if (v.id == _variantId) return v;
    }
    return null;
  }

  Future<void> _add(ProductVariant v, String title) async {
    final t = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    final safeTitle = title.length > CartLine.maxTitle ? title.substring(0, CartLine.maxTitle) : title;
    await ref.read(cartControllerProvider.notifier).add(CartLine(listingId: p.id, mpSkuId: v.id, qty: _qty, title: safeTitle));
    messenger.showSnackBar(
      SnackBar(
        content: Text(t.addedToCart),
        action: SnackBarAction(
          label: t.viewCart,
          onPressed: () {
            ref.read(shellTabProvider.notifier).show(ShellTab.cart);
            navigator.popUntil((r) => r.isFirst);
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final title = lang == 'ar' && (p.titleAr ?? '').isNotEmpty ? p.titleAr! : p.title;
    final description = lang == 'ar' && (p.descriptionAr ?? '').isNotEmpty ? p.descriptionAr : p.description;
    final prices = ref.watch(displayPricesProvider).value;
    final v = _variant;
    final images = [if (v?.imageUrl != null) v!.imageUrl!, ...p.images.where((i) => i != v?.imageUrl)];
    final canBuy = v != null && v.inStock && p.availableInCountry;
    final delivery = v == null ? null : ref.watch(productDeliveryProvider((p.id, v.id))).value;
    final window = delivery?.window;

    return Column(
      children: [
        Expanded(
          child: ListView(
            children: [
              AspectRatio(
                aspectRatio: 1,
                child: images.isEmpty
                    ? const NetImage(null)
                    : PageView.builder(
                        itemCount: images.length,
                        onPageChanged: (i) => setState(() => _image = i),
                        itemBuilder: (_, i) => NetImage(images[i], fit: BoxFit.contain, label: title),
                      ),
              ),
              if (images.length > 1)
                Padding(
                  padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      for (var i = 0; i < images.length; i++)
                        Container(
                          width: 8,
                          height: 8,
                          margin: const EdgeInsetsDirectional.symmetric(horizontal: 3),
                          decoration: BoxDecoration(shape: BoxShape.circle, color: i == _image ? AppColors.navy : AppColors.border),
                        ),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, key: const Key('product.title'), style: theme.textTheme.headlineSmall),
                    if ((p.shopName ?? '').isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.xs),
                      Text(t.productSoldBy(p.shopName!), style: theme.textTheme.bodyMedium),
                    ],
                    const SizedBox(height: AppSpacing.md),
                    if (v != null)
                      PriceText(
                        prices == null ? v.price : prices.show(v.price),
                        was: v.wasPrice == null ? null : (prices == null ? v.wasPrice : prices.show(v.wasPrice!)),
                        style: theme.textTheme.titleLarge,
                      ),
                    const SizedBox(height: AppSpacing.md),
                    Card(
                      child: Padding(
                        padding: const EdgeInsetsDirectional.all(AppSpacing.md),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const DdpBadge(),
                            if (window != null)
                              _InfoRow(
                                icon: Icons.local_shipping_outlined,
                                text: window.unit == DayUnit.businessDays
                                    ? t.deliveryBusinessDays(window.minDays, window.maxDays)
                                    : t.deliveryCalendarDays(window.minDays, window.maxDays),
                              ),
                            _InfoRow(icon: Icons.assignment_return_outlined, text: t.returns14),
                            _InfoRow(icon: Icons.lock_outline, text: t.securePayment),
                          ],
                        ),
                      ),
                    ),
                    if (!p.availableInCountry) ...[
                      const SizedBox(height: AppSpacing.md),
                      Text(t.productNotAvailable, style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.error)),
                    ],
                    if (p.variants.length > 1) ...[
                      const SizedBox(height: AppSpacing.lg),
                      Text(t.productChooseOption, style: theme.textTheme.titleSmall),
                      const SizedBox(height: AppSpacing.sm),
                      Wrap(
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.sm,
                        children: [
                          for (final o in p.variants)
                            ChoiceChip(
                              label: Text(o.label.isEmpty ? o.id : o.label),
                              selected: o.id == _variantId,
                              onSelected: o.inStock ? (_) => setState(() => _variantId = o.id) : null,
                            ),
                        ],
                      ),
                    ],
                    const SizedBox(height: AppSpacing.lg),
                    QuantityStepper(value: _qty, onChanged: (q) => setState(() => _qty = q)),
                    if ((description ?? '').isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.xl),
                      Text(t.productDescription, style: theme.textTheme.titleMedium),
                      const SizedBox(height: AppSpacing.sm),
                      // Seller text is shown as plain text only (never rendered as HTML).
                      Text(description!, style: theme.textTheme.bodyLarge),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
            child: FilledButton(
              key: const Key('product.add'),
              onPressed: canBuy ? () => _add(v, title) : null,
              child: Text(v != null && !v.inStock ? t.productOutOfStock : t.addToCart),
            ),
          ),
        ),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.only(top: AppSpacing.sm),
    child: Row(
      children: [
        Icon(icon, size: 20, color: AppColors.textSecondary),
        const SizedBox(width: AppSpacing.sm),
        Expanded(child: Text(text, style: Theme.of(context).textTheme.bodyMedium)),
      ],
    ),
  );
}
