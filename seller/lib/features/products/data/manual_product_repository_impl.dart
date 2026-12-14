// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../domain/manual_product.dart';

class ManualProductRepositoryImpl implements ManualProductRepository {
  ManualProductRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<ManualFormConfig> config() => _api.getObject(KinanPaths.configPublic, decodeConfig);

  static ManualFormConfig decodeConfig(JsonReader r) => ManualFormConfig(
    currency: (r.strOrNull('currency') ?? 'usd').toUpperCase(),
    aliexpressDeliveryDays: r.objOrNull('aliexpress')?.json['delivery_days']?.toString(),
    categories: [
      for (final c in r.objects('categories')) ProductCategory(c.str('id'), c.strOrNull('en') ?? c.str('id'), c.strOrNull('ar') ?? ''),
    ],
  );

  @override
  Future<ManualProduct> load(String id) => _api.getObject(SellerPaths.product(id), decodeProduct);

  /// Website `manualForm(id)`: own photos first, then the imported AliExpress photos; AliExpress costs are
  /// `cost_sale` (sale currency), Taobao costs `cost_cny`.
  static ManualProduct decodeProduct(JsonReader r) {
    final ae = r.strOrNull('source') == 'aliexpress';
    final currency = r.strOrNull('currency') ?? 'usd';
    final weight = r.numOrNull('weight_kg');
    return ManualProduct(
      id: r.str('id'),
      source: ae ? ManualSource.aliexpress : ManualSource.taobao,
      sourceLink: r.strOrNull('source_link') ?? '',
      title: r.strOrNull('title') ?? '',
      description: r.strOrNull('description') ?? '',
      titleAr: r.flag('ar_manual') ? r.strOrNull('title_ar') ?? '' : '',
      descriptionAr: r.flag('ar_manual') ? r.strOrNull('description_ar') ?? '' : '',
      keywords: r.strings('keywords').join(', '),
      category: r.strOrNull('category') ?? '',
      weightKg: weight == null ? '' : '$weight',
      images: [...r.strings('own_images'), if (ae) ...r.strings('images')],
      variants: [
        for (final s in r.objects('skus'))
          ManualVariant(
            name: s.strOrNull('props') ?? '',
            price: s.numOrNull('price') == null ? null : s.moneyFromMajor('price', currency),
            stock: s.intOrNull('stock') ?? 99,
            cost: switch (s.numOrNull(ae ? 'cost_sale' : 'cost_cny')) {
              null => null,
              final c => Money.fromMajor(c, ae ? currency : 'CNY'),
            },
          ),
      ],
    );
  }

  @override
  Future<String> submit(ManualProduct product) => product.isNew
      ? _api.postObject(SellerPaths.manualProduct, product.toJson(), _status)
      : _api.putObject(SellerPaths.editManualProduct(product.id!), product.toJson(), _status);

  static String _status(JsonReader r) => r.strOrNull('status') ?? '';
}
