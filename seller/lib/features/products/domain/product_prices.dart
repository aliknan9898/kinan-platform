// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/money/money.dart';

/// One option (sku) of a product on the website's price editor (`editorScreen()` Prices table).
class PriceOption {
  const PriceOption({required this.skuId, required this.label, required this.price, this.costCny, this.kinanPrice, this.stock});
  final String skuId;
  final String? label;
  final Money price;

  /// Supplier cost in yuan (imported products). Absent on Kinan-catalogue products, which show [kinanPrice] instead.
  final num? costCny;

  /// Kinan-catalogue products: the seller's cost; the price must be higher (`PATCH` refuses otherwise).
  final Money? kinanPrice;
  final int? stock;
}

/// The price editor of one product: `GET /api/seller/products/:id` plus `cny_rate` / AliExpress import from
/// `GET /api/config/public`.
class ProductPrices {
  const ProductPrices({
    required this.id,
    required this.title,
    required this.status,
    required this.source,
    required this.currency,
    required this.options,
    required this.cnyRate,
    this.fromKinanCatalogue = false,
    this.aliexpressProduct = false,
    this.aliexpressImport = false,
  });

  final String id;
  final String title;
  final String status;

  /// `taobao`, `cj`, `aliexpress`, `manual`, `kinan`, … (website `p.source`).
  final String source;
  final String currency;
  final List<PriceOption> options;

  /// Yuan per sale-currency unit (website `cfg.cny_rate`, default 7.2).
  final num cnyRate;
  final bool fromKinanCatalogue;
  final bool aliexpressProduct;
  final bool aliexpressImport;

  /// Website product row: "Refresh" (cost and stock from the supplier) for CJ, and AliExpress when its import works.
  bool get canRefresh => !fromKinanCatalogue && (source == 'cj' || (source == 'aliexpress' && aliexpressProduct && aliexpressImport));

  /// Website "Edit": manual and AliExpress products open the manual form (in the app too); imported products open
  /// the import editor, which stays on the website.
  bool get editsInApp => source == 'manual' || source == 'aliexpress';
  String get websiteEditPath => '/seller#/edit/$id';

  /// Website `costInSale()`, in minor units (display and markup only).
  double? costMinor(PriceOption o) => o.costCny == null || cnyRate <= 0 ? null : o.costCny! / cnyRate * 100;

  /// Website `costInSale()` shown next to the yuan cost: `money(cny / rate)`.
  Money? cost(PriceOption o) {
    final c = costMinor(o);
    return c == null ? null : Money(c.round(), currency);
  }

  /// Website `marginPct(price, cny)`: `round((price - cost) / price * 100)`, null without a price or a cost.
  int? marginPct(PriceOption o, Money price) {
    final c = costMinor(o);
    if (c == null || price.minor <= 0) return null;
    return ((price.minor - c) / price.minor * 100).round();
  }

  /// Website "Apply to all" markup: `round(costInSale(cny) * (1 + mk / 100) * 100) / 100`.
  Money? withMarkup(PriceOption o, num markupPct) {
    final c = costMinor(o);
    return c == null ? null : Money((c * (1 + markupPct / 100)).round(), currency);
  }
}

/// Website `marginCls()`: below 10% is low, below 25% fair.
enum MarginLevel { low, fair, good }

MarginLevel marginLevel(int pct) => pct < 10 ? MarginLevel.low : (pct < 25 ? MarginLevel.fair : MarginLevel.good);

/// A typed price ("12", "12.5", "12.50") → minor units, without going through a double. Null when it is not a
/// positive amount with at most two decimals.
Money? parsePrice(String text, String currency) {
  final m = RegExp(r'^(\d{1,7})(?:[.,](\d{1,2}))?$').firstMatch(text.trim());
  if (m == null) return null;
  final minor = int.parse(m[1]!) * 100 + int.parse((m[2] ?? '0').padRight(2, '0'));
  return minor > 0 ? Money(minor, currency.toUpperCase()) : null;
}
