// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../../products/data/seller_products_repository_impl.dart' show SellerProductsRepositoryImpl;
import '../domain/kinan_catalog.dart';

class KinanCatalogRepositoryImpl implements KinanCatalogRepository {
  KinanCatalogRepositoryImpl(this._api);
  final KinanApiClient _api;

  /// The list carries no currency: the website uses `cfg.currency` from `GET /api/config/public`.
  @override
  Future<CatalogPage> browse(CatalogQuery query) async {
    final config = _api.getObject(KinanPaths.configPublic, (r) => r.strOrNull('currency') ?? 'usd');
    final page = await _api.getObject(SellerPaths.kinanCatalog, (r) => r, query: {'q': query.q, 'dept': query.dept, 'page': query.page});
    return decodePage(page, await config);
  }

  static CatalogPage decodePage(JsonReader r, String currency) => CatalogPage(
    page: r.intOrNull('page') ?? 1,
    pages: r.intOrNull('pages') ?? 1,
    total: r.intOrNull('total') ?? 0,
    departments: [for (final d in r.objects('departments')) CatalogDepartment(d.str('id'), d.strOrNull('name') ?? d.str('id'))],
    items: [
      for (final x in r.objects('items'))
        CatalogItem(
          id: x.str('id'),
          title: x.strOrNull('title') ?? '',
          imageUrl: x.strOrNull('image'),
          kinanPrice: x.moneyFromMajor('kinan_price', currency),
          options: x.intOrNull('options') ?? 1,
          deliveryDays: x.intOrNull('delivery_days'),
          added: x.flag('added'),
        ),
    ],
  );

  @override
  Future<CatalogDetails> details(String id) => _api.getObject(SellerPaths.kinanCatalogItem(id), decodeDetails);

  static CatalogDetails decodeDetails(JsonReader r) {
    final currency = r.strOrNull('currency') ?? 'usd';
    return CatalogDetails(
      id: r.str('id'),
      title: r.strOrNull('title') ?? '',
      images: r.strings('images'),
      deliveryDays: r.intOrNull('delivery_days'),
      competing: [
        for (final o in r.objects('competing_offers'))
          CompetingOffer(o.strOrNull('shop_name') ?? '', o.moneyFromMajor('price', o.strOrNull('currency') ?? currency)),
      ],
      options: [
        for (final o in r.objects('options'))
          CatalogOption(
            skuId: o.str('mp_sku_id'),
            label: o.strOrNull('props') ?? 'Standard',
            stock: o.intOrNull('stock'),
            kinanPrice: o.moneyFromMajor('kinan_price', currency),
            suggestedPrice: o.moneyFromMajor('suggested_price', currency),
          ),
      ],
    );
  }

  @override
  Future<void> add(String id, Map<String, Money> prices) => _api.postObject(SellerPaths.kinanCatalogItem(id), {
    'prices': {for (final e in prices.entries) e.key: SellerProductsRepositoryImpl.major(e.value)},
  }, (_) {});
}
