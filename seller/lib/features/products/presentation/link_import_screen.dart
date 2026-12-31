// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart' show sellerMoney;
import '../../../l10n/seller_localizations.dart';
import '../../../l10n/server_text.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import '../../catalog/catalog_module.dart';
import '../domain/manual_product.dart';
import '../domain/supplier_import.dart';
import '../products_module.dart';
import 'manual_product_screen.dart';
import 'product_prices_screen.dart';
import 'supplier_review_screen.dart';

/// Website "Add product" (`addStart()`): paste a link and Kinan reads the product, or search Kinan's catalogue.
class LinkImportScreen extends ConsumerStatefulWidget {
  const LinkImportScreen({super.key});

  @override
  ConsumerState<LinkImportScreen> createState() => _LinkImportScreenState();
}

class _LinkImportScreenState extends ConsumerState<LinkImportScreen> {
  final _link = TextEditingController();
  final _search = TextEditingController();
  bool _busy = false;
  String? _error;

  /// Offered when the product cannot be read (or is only partly read): the manual form, already filled in.
  ManualProduct? _draft;
  PagePreview? _page;

  @override
  void dispose() {
    _link.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _push(Widget screen) => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

  Future<void> _read() async {
    final t = SellerLocalizations.of(context);
    final link = classifyProductLink(_link.text);
    setState(() {
      _error = link == null ? t.pasteValidLink : null;
      _draft = null;
      _page = null;
    });
    if (link == null) return;
    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      switch (link.source) {
        case LinkSource.kinan:
          await _kinan(link.link);
        case LinkSource.external:
          await _external(link.link);
        case _:
          await _supplier(link);
      }
    } catch (e) {
      if (mounted) setState(() => _error = sellerErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _kinan(String link) async {
    final t = SellerLocalizations.of(context);
    final id = kinanProductId(link);
    if (id == null) return setState(() => _error = t.pasteKinanProductPage);
    try {
      await ref.read(kinanCatalogRepositoryProvider).details(id);
    } on ApiException catch (e) {
      if (e.statusCode != 404) rethrow;
      if (mounted) setState(() => _error = t.kinanNotForResale);
      return;
    }
    if (mounted) await _push(CatalogAddScreen(productId: id));
  }

  Future<void> _external(String link) async {
    try {
      final page = await ref.read(supplierImportRepositoryProvider).page(link);
      if (!mounted) return;
      setState(() {
        _page = page;
        _draft = ManualProduct(sourceLink: link, title: page.title, description: page.description);
      });
    } on ApiException catch (e) {
      if (e.statusCode == 422 && mounted) setState(() => _draft = ManualProduct(sourceLink: link));
      rethrow;
    }
  }

  Future<void> _supplier(ProductLink link) async {
    final t = SellerLocalizations.of(context);
    final shop = ref.read(sellerShopProvider).value;
    if (shop != null && !shop.supplierImports) return setState(() => _error = t.supplierImportOff);
    if (shop != null && shop.unavailableSources.contains(link.source.name)) {
      return setState(() {
        _error = t.supplierUnavailable;
        // AliExpress products can be typed in by hand; Kinan buys them there when they sell.
        if (link.source == LinkSource.aliexpress) _draft = ManualProduct(source: ManualSource.aliexpress, sourceLink: link.link);
      });
    }
    final repo = ref.read(supplierImportRepositoryProvider);
    final product = await repo.preview(link);
    final existing = product.taobaoId == null ? null : await repo.existingTaobao(product.taobaoId!);
    if (!mounted) return;
    if (existing != null) {
      showKToast(context, t.alreadyHaveProduct);
      return _push(ProductPricesScreen(productId: existing));
    }
    await _push(SupplierReviewScreen(product: product));
  }

  @override
  Widget build(BuildContext context) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final shop = ref.watch(sellerShopProvider).value;
    final page = _page;
    final draft = _draft;
    return Scaffold(
      appBar: AppBar(title: Text(t.addFromLink)),
      body: shop != null && shop.status != ShopStatus.active
          ? KPage(
              children: [
                const SizedBox(height: AppSpacing.lg),
                KErrorText(t.shopNotActiveForProducts),
              ],
            )
          : KPage(
              children: [
                const SizedBox(height: AppSpacing.md),
                KBand(title: t.linkBandTitle, subtitle: t.linkBandBody, art: KArt.addproduct),
                const SizedBox(height: AppSpacing.lg),
                KPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: AppSpacing.md,
                    children: [
                      KField(
                        label: t.productLink,
                        child: TextField(
                          key: const Key('import.link'),
                          controller: _link,
                          enabled: !_busy,
                          maxLength: 2000,
                          keyboardType: TextInputType.url,
                          textDirection: TextDirection.ltr,
                          onSubmitted: (_) => _read(),
                          decoration: InputDecoration(hintText: t.pasteProductLink, counterText: ''),
                        ),
                      ),
                      Text(t.linkSuppliers, style: type.body(size: 12, color: k.muted)),
                      KButton(
                        key: const Key('import.read'),
                        label: t.getProductDetails,
                        block: true,
                        busy: _busy,
                        onPressed: _busy ? null : _read,
                      ),
                      if (_error != null) KErrorText(_error!, key: const Key('import.error')),
                      if (page != null) ...[
                        Text(page.title, style: type.body(size: 15, weight: FontWeight.w700)),
                        Text(
                          page.host,
                          textDirection: TextDirection.ltr,
                          style: type.body(size: 12, color: k.muted),
                        ),
                        if (page.description.isNotEmpty) Text(page.description, maxLines: 6, overflow: TextOverflow.ellipsis),
                        if (page.price != null) Text('${t.sourcePrice}: ${sellerMoney(page.price!)}'),
                      ],
                      if (draft != null)
                        KButton(
                          key: const Key('import.manual'),
                          label: t.continueManually,
                          block: true,
                          variant: KButtonVariant.ghost,
                          onPressed: () => _push(ManualProductScreen(draft: draft)),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                KPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: AppSpacing.md,
                    children: [
                      KField(
                        label: t.searchToAdd,
                        child: TextField(
                          key: const Key('import.search'),
                          controller: _search,
                          maxLength: 80,
                          textInputAction: TextInputAction.search,
                          onSubmitted: (q) => _push(KinanCatalogScreen(query: q.trim())),
                          decoration: InputDecoration(hintText: t.searchToAddHint, counterText: ''),
                        ),
                      ),
                      KButton(
                        key: const Key('import.searchGo'),
                        label: t.search,
                        variant: KButtonVariant.ghost,
                        onPressed: () => _push(KinanCatalogScreen(query: _search.text.trim())),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}
