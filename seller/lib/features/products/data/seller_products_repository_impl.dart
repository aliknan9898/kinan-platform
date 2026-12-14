// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../../orders/data/seller_orders_repository_impl.dart' show SellerOrdersRepositoryImpl;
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
}
