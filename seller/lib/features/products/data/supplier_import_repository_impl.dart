// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_core/core/network/kinan_api_client.dart';

import '../../../core/seller_paths.dart';
import '../domain/manual_product.dart';
import '../domain/supplier_import.dart';
import 'manual_product_repository_impl.dart';

class SupplierImportRepositoryImpl implements SupplierImportRepository {
  SupplierImportRepositoryImpl(this._api);
  final KinanApiClient _api;

  /// CJ and Banggood name a product by `ref`, Taobao and AliExpress by `link`.
  static String _key(LinkSource s) => s == LinkSource.cj || s == LinkSource.banggood ? 'ref' : 'link';

  @override
  Future<SupplierProduct> preview(ProductLink link) async {
    final (config, rate) = await _api.getObject(
      KinanPaths.configPublic,
      (r) => (ManualProductRepositoryImpl.decodeConfig(r), r.numOrNull('cny_rate') ?? 7.2),
    );
    return _api.postObject(SellerPaths.supplierPreview(link.source.name), {
      _key(link.source): link.link,
    }, (r) => decode(r, link, config, rate));
  }

  static SupplierProduct decode(JsonReader r, ProductLink link, ManualFormConfig config, num cnyRate) {
    final taobao = link.source == LinkSource.taobao;
    String? id(String k) => r.json[k]?.toString();
    return SupplierProduct(
      source: link.source,
      ref:
          switch (link.source) {
            // The pasted text may be a short link that expires before the seller is done.
            LinkSource.taobao => id('taobao_item_id'),
            LinkSource.cj => id('cj_pid'),
            LinkSource.banggood => id('bg_pid'),
            _ => null,
          } ??
          link.link,
      title: r.strOrNull('title') ?? '',
      description: plainText(r.strOrNull('description') ?? ''),
      images: r.strings('images'),
      withMaterial: r.strOrNull('item_type') != 'WITHOUT_MATERIAL',
      taobaoId: taobao ? id('taobao_item_id') : null,
      warehouse: link.source == LinkSource.banggood ? r.strOrNull('warehouse') : null,
      config: config,
      cnyRate: cnyRate,
      options: [
        for (final s in r.objects('skus'))
          SupplierOption(
            skuId: s.str('mp_sku_id'),
            label: switch (s.strOrNull('props')?.trim()) {
              null || '' || 'Standard' => null,
              final String v => v,
            },
            cost: Money.fromMajor(s.numOrNull(taobao ? 'cost_cny' : 'cost_sale') ?? 0, taobao ? 'CNY' : config.currency),
            suggested: s.moneyFromMajor('suggested_price', config.currency),
            stock: s.intOrNull('stock'),
          ),
      ],
    );
  }

  @override
  Future<String?> existingTaobao(String taobaoId) async => (await _api.getList(
    SellerPaths.products,
    (r) => r.json['taobao_item_id']?.toString() == taobaoId ? r.str('id') : null,
  )).nonNulls.firstOrNull;

  @override
  Future<void> publish(SupplierProduct product, SupplierListing listing) =>
      _api.postObject(SellerPaths.supplierPublish(product.source.name), {
        _key(product.source): product.ref,
        'title': listing.title.trim(),
        'description': listing.description.trim(),
        'category': listing.category,
        if (listing.keywords.trim().isNotEmpty) 'keywords': listing.keywords.trim(),
        'prices': {for (final e in listing.prices.entries) e.key: num.parse(e.value.amountText)},
        if (listing.ownImages.isNotEmpty) ...{'own_images': listing.ownImages, 'images_rights_confirmed': true},
      }, (_) {});

  @override
  Future<PagePreview> page(String link) => _api.postObject(SellerPaths.linkPreview, {'link': link}, (r) {
    final price = r.numOrNull('price');
    final currency = r.strOrNull('currency') ?? '';
    return PagePreview(
      title: r.strOrNull('title') ?? '',
      host: r.strOrNull('host') ?? '',
      description: plainText(r.strOrNull('description') ?? ''),
      price: price == null || currency.length != 3 ? null : Money.fromMajor(price, currency),
    );
  });

  @override
  Future<BulkResult> upload(List<Map<String, String>> rows) => _api.postObject(
    SellerPaths.bulkProducts,
    {'rows': rows},
    (r) => (
      created: r.intOrNull('created') ?? 0,
      failures: [
        for (final x in r.objects('results'))
          if (!x.flag('ok')) (row: x.intOrNull('row') ?? 0, title: x.strOrNull('title') ?? '', error: x.strOrNull('error') ?? ''),
      ],
    ),
  );
}
