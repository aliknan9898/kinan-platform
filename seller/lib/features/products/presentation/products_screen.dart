// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../domain/seller_product.dart';
import '../../catalog/catalog_module.dart';
import '../products_module.dart';
import 'manual_product_screen.dart';
import 'product_prices_screen.dart';

/// Website `PRODUCT_STATUS`: label and pill tone of a product status.
(String, PillTone) productStatus(SellerLocalizations t, String status) => switch (status) {
  'pending_review' => (t.fReview, PillTone.warn),
  'active' => (t.fLive, PillTone.ok),
  'paused' => (t.fPaused, PillTone.neutral),
  'rejected' => (t.fChanges, PillTone.bad),
  'unavailable' => (t.stUnavailable, PillTone.bad),
  _ => (status, PillTone.neutral),
};

/// Website `products()`: status filters with counts, one row per product (photo, title, status, price range,
/// options, Kinan's note, supplier error), Pause / Go live / Remove, paging.
class ProductsScreen extends ConsumerStatefulWidget {
  const ProductsScreen({super.key});

  @override
  ConsumerState<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends ConsumerState<ProductsScreen> {
  ProductFilter _filter = ProductFilter.all;
  int _page = 1;
  final Set<String> _picked = {};
  final Set<String> _busy = {};

  (ProductFilter, int) get _key => (_filter, _page);

  Future<void> _act(SellerProduct p, Future<void> Function() action, String done) async {
    setState(() => _busy.add(p.id));
    try {
      await action();
      if (!mounted) return;
      showKToast(context, done);
      ref.invalidate(sellerProductsProvider(_key));
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy.remove(p.id));
    }
  }

  Future<void> _remove(List<String> ids) async {
    final t = SellerLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text('${t.bulkWarning} (${ids.length})'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: KActionLabel(t.cancel)),
          TextButton(
            key: const Key('product.remove.confirm'),
            onPressed: () => Navigator.pop(c, true),
            child: KActionLabel(t.removeProduct),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final key = _key;
    setState(() => _busy.addAll(ids));
    try {
      final count = await ref.read(sellerProductsRepositoryProvider).remove(ids);
      if (!mounted) return;
      showKToast(context, t.removedCount(count));
      setState(() {
        _picked.removeAll(ids);
        if (key == _key) _page = 1;
      });
      ref.invalidate(sellerProductsProvider);
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => _busy.removeAll(ids));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final labels = {
      ProductFilter.all: t.fAll,
      ProductFilter.active: t.fLive,
      ProductFilter.pendingReview: t.fReview,
      ProductFilter.rejected: t.fChanges,
      ProductFilter.paused: t.fPaused,
    };
    final data = ref.watch(sellerProductsProvider(_key));
    final counts = data.value?.counts ?? const <String, int>{};
    return KPage(
      onRefresh: () {
        setState(_picked.clear);
        return ref.refresh(sellerProductsProvider(_key).future);
      },
      children: [
        SellerPageHead(t.productsTitle),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: KButton(key: const Key('products.add'), label: t.addProduct, onPressed: () => openAddProduct(context, ref)),
        ),
        const SizedBox(height: AppSpacing.md),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: [
            KButton(
              key: const Key('products.catalog'),
              label: t.kinanCatalogTitle,
              small: true,
              variant: KButtonVariant.ghost,
              onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const KinanCatalogScreen())),
            ),
            KButton(
              key: const Key('products.manual'),
              label: t.addManually,
              small: true,
              variant: KButtonVariant.ghost,
              onPressed: () => Navigator.of(context).push(MaterialPageRoute<bool>(builder: (_) => const ManualProductScreen())),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final f in ProductFilter.values)
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: AppSpacing.sm),
                  child: KChip(
                    key: Key('products.filter.${f.api}'),
                    label: '${labels[f]} (${counts[f.api] ?? 0})',
                    selected: f == _filter,
                    onTap: () => setState(() {
                      _picked.clear();
                      _filter = f;
                      _page = 1;
                    }),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        ...data.when(
          loading: () => const [SizedBox(height: 240, child: LoadingView())],
          error: (e, _) => [ErrorView(error: e, onRetry: () => ref.invalidate(sellerProductsProvider(_key)))],
          data: (result) => [
            if (result.page.items.isNotEmpty)
              Builder(
                builder: (context) {
                  final page = result.page.items.map((p) => p.id).toList();
                  final selected = page.where(_picked.contains).toList();
                  return Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      TextButton(
                        key: const Key('products.select'),
                        onPressed: _busy.isNotEmpty
                            ? null
                            : () => setState(() {
                                _picked.clear();
                                if (selected.length != page.length) _picked.addAll(page);
                              }),
                        child: KActionLabel('${t.pickPage} (${selected.length}/${page.length})'),
                      ),
                      if (selected.isNotEmpty)
                        TextButton(
                          key: const Key('products.remove'),
                          onPressed: _busy.isNotEmpty ? null : () => _remove(selected),
                          child: KActionLabel(t.removeProduct),
                        ),
                    ],
                  );
                },
              ),
            if (result.page.items.isEmpty)
              KEmptyState(
                key: const Key('products.empty'),
                art: KArt.addproduct,
                title: (counts['all'] ?? 0) > 0 ? t.productsEmptyFiltered : t.productsEmpty,
                action: KButton(label: t.addOnWeb, onPressed: () => ref.read(openSitePageProvider)('/seller#/add')),
              )
            else
              KPanel(
                padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel, vertical: 4),
                child: Column(
                  children: [
                    for (final (i, p) in result.page.items.indexed) ...[
                      if (i > 0) Divider(height: 1, color: k.line),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: Checkbox(
                          key: Key('pick.${p.id}'),
                          semanticLabel: p.title,
                          value: _picked.contains(p.id),
                          onChanged: _busy.isNotEmpty
                              ? null
                              : (yes) => setState(() {
                                  if (yes == true) {
                                    _picked.add(p.id);
                                  } else {
                                    _picked.remove(p.id);
                                  }
                                }),
                        ),
                      ),
                      _ProductRow(
                        product: p,
                        busy: _busy.contains(p.id),
                        onPause: () => _act(p, () => ref.read(sellerProductsRepositoryProvider).setStatus(p.id, 'paused'), t.productPaused),
                        onGoLive: () => _act(p, () => ref.read(sellerProductsRepositoryProvider).setStatus(p.id, 'active'), t.productLive),
                        onRemove: () => _remove([p.id]),
                        onEdit: () =>
                            Navigator.of(context).push(MaterialPageRoute<bool>(builder: (_) => ProductPricesScreen(productId: p.id))),
                      ),
                    ],
                  ],
                ),
              ),
            SellerPager(
              page: result.page.page,
              pages: result.page.pages,
              onPage: (n) => setState(() {
                _picked.clear();
                _page = n;
              }),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        Text(t.productsReviewNote, style: type.body(size: 13, color: k.muted)),
      ],
    );
  }
}

class _ProductRow extends StatelessWidget {
  const _ProductRow({
    required this.product,
    required this.busy,
    required this.onPause,
    required this.onGoLive,
    required this.onRemove,
    required this.onEdit,
  });
  final SellerProduct product;
  final VoidCallback onEdit;
  final bool busy;
  final VoidCallback onPause;
  final VoidCallback onGoLive;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final p = product;
    final (label, tone) = productStatus(t, p.status);
    final lo = p.lowest;
    final hi = p.highest;
    final price = lo == null ? '' : (hi != null && hi.minor != lo.minor ? '${sellerMoney(lo)} – ${sellerMoney(hi)}' : sellerMoney(lo));
    return Padding(
      key: Key('product.${p.id}'),
      padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.md),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: AppRadius.md,
            child: ColoredBox(
              color: k.soft,
              child: SizedBox.square(dimension: 64, child: p.imageUrl == null ? null : NetImage(p.imageUrl)),
            ),
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  p.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: type.body(size: 14, weight: FontWeight.w600),
                ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    KPill(label, tone: tone),
                    Text('$price · ${t.options(p.prices.length)}', style: type.body(size: 13, color: k.muted)),
                  ],
                ),
                if (p.status == 'rejected' && p.reviewNote != null)
                  Text(t.kinanNote(p.reviewNote!), style: type.body(size: 12, color: k.bad)),
                if (p.syncError != null) Text(p.syncError!, style: type.body(size: 12, color: k.warn)),
                if (p.fromKinanCatalogue) ...[const SizedBox(height: 4), KPill(t.kinanCatalogue)],
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.sm,
                  children: [
                    KButton(
                      key: Key('product.${p.id}.edit'),
                      label: p.fromKinanCatalogue ? t.changePrice : t.editPrices,
                      small: true,
                      variant: KButtonVariant.ghost,
                      onPressed: busy ? null : onEdit,
                    ),
                    if (p.status == 'active')
                      KButton(
                        key: Key('product.${p.id}.pause'),
                        label: t.pause,
                        small: true,
                        variant: KButtonVariant.ghost,
                        busy: busy,
                        onPressed: busy ? null : onPause,
                      ),
                    if (p.status == 'paused')
                      KButton(
                        key: Key('product.${p.id}.live'),
                        label: t.goLive,
                        small: true,
                        busy: busy,
                        onPressed: busy ? null : onGoLive,
                      ),
                    KButton(
                      key: Key('product.${p.id}.remove'),
                      label: t.removeProduct,
                      small: true,
                      variant: KButtonVariant.quiet,
                      onPressed: busy ? null : onRemove,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
