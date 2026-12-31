// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

import 'manual_product.dart' show ManualFormConfig;
import 'product_prices.dart';

/// Where a pasted product link leads (website `sourceDomains`). [kinan] is Kinan's own catalogue, [external] any other
/// site: its title and description fill the manual form.
enum LinkSource {
  kinan(['kinan.shop']),
  taobao(['taobao.com', 'taobao.global', 'tb.cn', 'tmall.com', 'tmall.hk']),
  aliexpress(['aliexpress.com', 'aliexpress.us', 'aliexpress.ru']),
  cj(['cjdropshipping.com']),
  banggood(['banggood.com']),
  external([]);

  const LinkSource(this.domains);
  final List<String> domains;
}

typedef ProductLink = ({String link, LinkSource source});

final _url = RegExp(r'''https?://[^\s「」【】"'<>，。]+''', caseSensitive: false);
final _bare = RegExp(r'^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$', caseSensitive: false);

/// Website `classifyProductLink()`: the first link in the pasted text (a supplier app shares text around it), or null.
ProductLink? classifyProductLink(String text) {
  final value = text.trim();
  final found = _url.firstMatch(value)?.group(0) ?? (_bare.hasMatch(value) ? 'https://$value' : null);
  final uri = found == null ? null : Uri.tryParse(found);
  if (uri == null || uri.host.isEmpty || uri.userInfo.isNotEmpty || uri.hasPort) return null;
  final host = uri.host.toLowerCase();
  final source = LinkSource.values.firstWhere(
    (s) => s.domains.any((d) => host == d || host.endsWith('.$d')),
    orElse: () => LinkSource.external,
  );
  final link = uri.toString();
  return link.length > (source == LinkSource.kinan ? 2000 : 500) ? null : (link: link, source: source);
}

/// The product id of a kinan.shop product page (`/p/…` or `#/p/…`), or null.
String? kinanProductId(String link) {
  final uri = Uri.tryParse(link);
  final page = RegExp(r'^/p/([\w-]{1,80})/?$');
  return (page.firstMatch(uri?.fragment.split('?').first ?? '') ?? page.firstMatch(uri?.path ?? ''))?.group(1);
}

/// Website `plain()`: supplier descriptions are HTML; sellers edit plain text.
String plainText(String html) => html
    .replaceAll(RegExp(r'<style[\s\S]*?</style>|<script[\s\S]*?</script>', caseSensitive: false), '')
    .replaceAll(RegExp('<[^>]+>'), ' ')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();

class SupplierOption {
  const SupplierOption({required this.skuId, required this.label, required this.cost, required this.suggested, this.stock});
  final String skuId;

  /// Null: the product has no options ("Standard").
  final String? label;

  /// Yuan for Taobao, the sale currency for the suppliers that ship straight to the customer.
  final Money cost;

  /// The server's price from the shop's default markup.
  final Money suggested;
  final int? stock;
}

/// A supplier's product read by the server, not saved yet (`POST /api/seller/products/…/preview`).
class SupplierProduct {
  const SupplierProduct({
    required this.source,
    required this.ref,
    required this.title,
    required this.description,
    required this.images,
    required this.options,
    required this.config,
    required this.cnyRate,
    this.taobaoId,
    this.withMaterial = true,
    this.warehouse,
  });

  final LinkSource source;

  /// What publishing names the product by: the supplier's product id, or the pasted link (AliExpress).
  final String ref;
  final String title;
  final String description;
  final List<String> images;
  final List<SupplierOption> options;
  final ManualFormConfig config;
  final num cnyRate;
  final String? taobaoId;

  /// False: Taobao does not let its photos be used, so the seller must add their own.
  final bool withMaterial;

  /// Banggood: the warehouse it ships from.
  final String? warehouse;

  /// The price table's sums (margin, markup), shared with the price editor. Only Taobao shows them, as on the website:
  /// the cost of the direct suppliers does not include their shipping.
  ProductPrices get prices => ProductPrices(
    id: '',
    title: title,
    status: 'pending_review',
    source: source.name,
    currency: config.currency,
    cnyRate: cnyRate,
    options: [
      for (final o in options)
        PriceOption(
          skuId: o.skuId,
          label: o.label,
          price: o.suggested,
          stock: o.stock,
          costCny: source == LinkSource.taobao ? o.cost : null,
        ),
    ],
  );
}

/// What the seller sends for review.
class SupplierListing {
  const SupplierListing({
    required this.title,
    required this.description,
    required this.category,
    required this.keywords,
    required this.prices,
    this.ownImages = const [],
  });
  final String title;
  final String description;
  final String category;
  final String keywords;
  final Map<String, Money> prices;

  /// Taobao only. The seller confirmed the right to use them before this was built.
  final List<String> ownImages;
}

/// A page outside the known suppliers (`POST /api/seller/products/link-preview`).
class PagePreview {
  const PagePreview({required this.title, required this.host, this.description = '', this.price});
  final String title;
  final String host;
  final String description;
  final Money? price;
}

typedef BulkFailure = ({int row, String title, String error});
typedef BulkResult = ({int created, List<BulkFailure> failures});

abstract interface class SupplierImportRepository {
  /// Reads the product at the supplier; saves nothing.
  Future<SupplierProduct> preview(ProductLink link);

  /// The id of this Taobao product in the seller's shop already, or null.
  Future<String?> existingTaobao(String taobaoId);

  /// Creates the product for Kinan's review. The same product again updates the seller's copy, never adds a second.
  Future<void> publish(SupplierProduct product, SupplierListing listing);
  Future<PagePreview> page(String link);

  /// Creates every product of the file for Kinan's review. Sending a file twice adds the products twice.
  Future<BulkResult> upload(List<Map<String, String>> rows);
}
