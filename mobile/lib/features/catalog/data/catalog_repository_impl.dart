// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import '../../../core/network/kinan_api_client.dart';
import '../domain/product.dart';

/// `GET catalog?view=card`, `GET catalog/:id`, `GET config/public` (fx). Prices arrive in major units of the listing
/// currency (`min_price: 12.5`, `currency: "usd"`) and become [Money] here.
class CatalogRepositoryImpl implements CatalogRepository {
  CatalogRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<CatalogPage> browse({String? query, String? category, int offset = 0, int limit = 40, String? country}) => _api.getObject(
    KinanPaths.catalog,
    (r) => CatalogPage(total: r.intOrNull('total') ?? 0, items: r.objects('items').map(_card).toList()),
    query: {
      'view': 'card',
      'offset': offset,
      'limit': limit.clamp(1, 60),
      if ((query ?? '').trim().isNotEmpty) 'q': query!.trim(),
      'category': ?category,
      if (country != null) 'country': country.toUpperCase(),
    },
  );

  @override
  Future<ProductDetail> product(String id, {String? country}) => _api.getObject(KinanPaths.product(id), (r) {
    final cur = r.str('currency');
    final images = r.strings('images');
    return ProductDetail(
      id: r.str('id'),
      title: r.str('title'),
      titleAr: r.strOrNull('title_ar'),
      description: r.strOrNull('description'),
      descriptionAr: r.strOrNull('description_ar'),
      images: images,
      shopName: r.objOrNull('shop')?.strOrNull('name'),
      availableInCountry: r.objOrNull('availability')?.json['available'] != false,
      variants: [
        for (final s in r.objects('skus'))
          ProductVariant(
            id: s.str('mp_sku_id'),
            label: s.strOrNull('props') ?? '',
            price: s.moneyFromMajor('price', cur),
            wasPrice: s.numOrNull('was') == null ? null : s.moneyFromMajor('was', cur),
            inStock: s.flag('in_stock'),
            imageUrl: s.strOrNull('image'),
          ),
      ],
    );
  }, query: {if (country != null) 'country': country.toUpperCase()});

  @override
  Future<FxRates> fxRates() => _api.getObject(KinanPaths.configPublic, (r) {
    final fx = r.objOrNull('fx');
    final base = (fx?.strOrNull('base') ?? r.strOrNull('currency') ?? 'USD').toUpperCase();
    final rates = <String, double>{};
    final raw = fx?.json['rates'];
    if (raw is Map) {
      for (final e in raw.entries) {
        if (e.key is String && e.value is num && (e.value as num) > 0) rates[(e.key as String).toUpperCase()] = (e.value as num).toDouble();
      }
    }
    return FxRates(base: base, rates: rates, updatedAt: fx?.timeOrNull('updated_at'));
  });

  static ProductCard _card(JsonReader c) {
    final cur = c.str('currency');
    final images = c.strings('images');
    return ProductCard(
      id: c.str('id'),
      title: c.str('title'),
      titleAr: c.strOrNull('title_ar'),
      price: c.moneyFromMajor('min_price', cur),
      wasPrice: c.numOrNull('was_min_price') == null ? null : c.moneyFromMajor('was_min_price', cur),
      imageUrl: images.isEmpty ? null : images.first,
      shopName: c.objOrNull('shop')?.strOrNull('name'),
      rating: c.numOrNull('rating'),
    );
  }
}
