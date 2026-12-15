// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../../orders/orders_module.dart' show SellerOrdersRepositoryImpl, variantLabel;
import '../domain/product_prices.dart';
import '../domain/seller_product.dart';

class SellerProductsRepositoryImpl implements SellerProductsRepository {
  SellerProductsRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<ProductsPage> page(ProductFilter filter, int page) => _api.getObject(
    SellerPaths.products,
    (r) => ProductsPage(
      page: SellerOrdersRepositoryImpl.decodePage(r, decodeProduct),
      counts: {for (final f in ProductFilter.values) f.api: r.objOrNull('counts')?.intOrNull(f.api) ?? 0},
    ),
    query: {'page': page, 'status': filter.api},
  );

  static SellerProduct decodeProduct(JsonReader r) {
    final currency = r.strOrNull('currency') ?? 'usd';
    final images = [...r.strings('own_images'), ...r.strings('images')].where((u) => u.isNotEmpty);
    String? text(String? v) => (v ?? '').trim().isEmpty ? null : v;
    return SellerProduct(
      id: r.str('id'),
      title: r.strOrNull('title') ?? '',
      status: r.strOrNull('status') ?? '',
      prices: [
        for (final s in r.objects('skus'))
          if (s.numOrNull('price') != null) s.moneyFromMajor('price', currency),
      ],
      imageUrl: images.firstOrNull,
      reviewNote: text(r.objOrNull('review')?.strOrNull('reason')),
      syncError: text(r.strOrNull('sync_error')),
      fromKinanCatalogue: r.flag('supplier_hidden') || r.strOrNull('source') == 'kinan',
    );
  }

  @override
  Future<void> setStatus(String id, String status) => _api.patchObject(SellerPaths.product(id), {'status': status}, (_) {});

  @override
  Future<int> remove(List<String> ids) => _api.postObject(SellerPaths.removeProducts, {'ids': ids}, (r) => r.intOrNull('removed') ?? 0);

  /// [config] is `GET /api/config/public`.
  static ProductPrices decodePrices(JsonReader r, JsonReader config) {
    final currency = (r.strOrNull('currency') ?? config.strOrNull('currency') ?? 'usd').toUpperCase();
    final kinan = r.flag('supplier_hidden') || r.strOrNull('source') == 'kinan';
    return ProductPrices(
      id: r.str('id'),
      title: r.strOrNull('title') ?? '',
      status: r.strOrNull('status') ?? '',
      source: kinan ? 'kinan' : (r.strOrNull('source') ?? 'taobao'),
      currency: currency,
      cnyRate: config.numOrNull('cny_rate') ?? 7.2,
      fromKinanCatalogue: kinan,
      aliexpressProduct: (r.strOrNull('ae_product_id') ?? '').isNotEmpty,
      aliexpressImport: config.objOrNull('aliexpress')?.flag('import') ?? false,
      options: [
        for (final s in r.objects('skus'))
          PriceOption(
            skuId: s.str('mp_sku_id'),
            label: variantLabel(s.strOrNull('props')),
            price: s.numOrNull('price') == null ? Money(0, currency) : s.moneyFromMajor('price', currency),
            costCny: s.numOrNull('cost_cny') == null ? null : s.moneyFromMajor('cost_cny', 'CNY'),
            kinanPrice: s.numOrNull('kinan_price') == null ? null : s.moneyFromMajor('kinan_price', currency),
            stock: s.intOrNull('stock'),
          ),
      ],
    );
  }

  @override
  Future<ProductPrices> prices(String id) async {
    final config = await _api.getObject(KinanPaths.configPublic, (r) => r);
    final product = await _api.getObject(SellerPaths.product(id), (r) => r);
    return decodePrices(product, config);
  }

  /// Exact decimal text of the amount as a JSON number (the API reads major units); never computed in floating point.
  static num major(Money m) => num.parse(m.amountText);

  @override
  Future<void> setPrices(String id, Map<String, Money> prices) => _api.patchObject(SellerPaths.product(id), {
    'prices': {for (final e in prices.entries) e.key: major(e.value)},
  }, (_) {});

  @override
  Future<void> refresh(String id) => _api.postObject(SellerPaths.resyncProduct(id), null, (_) {});
}
