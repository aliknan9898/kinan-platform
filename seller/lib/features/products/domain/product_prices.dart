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
  final Money? costCny;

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

  // Keep the fractional minor unit until the final rounding step.
  (BigInt, BigInt)? _cost(PriceOption o) {
    final yuan = o.costCny;
    if (yuan == null || !cnyRate.isFinite || cnyRate <= 0) return null;

    final (n, d) = _ratio(cnyRate);
    return (BigInt.from(yuan.minor) * d, n);
  }

  Money? cost(PriceOption o) {
    final c = _cost(o);
    return c == null ? null : Money(_round(c.$1, c.$2), currency);
  }

  int? marginPct(PriceOption o, Money price) {
    final c = _cost(o);
    if (c == null || price.minor <= 0) return null;
    final sale = BigInt.from(price.minor) * c.$2;
    return _round((sale - c.$1) * BigInt.from(100), sale);
  }

  Money? withMarkup(PriceOption o, num markupPct) {
    final c = _cost(o);
    if (c == null || !markupPct.isFinite) return null;
    final (n, d) = _ratio(markupPct);
    final scale = d * BigInt.from(100);
    return Money(_round(c.$1 * (scale + n), c.$2 * scale), currency);
  }

  /// B5 preview of what one sale of [o] at [price] leaves the seller, the way the server books it
  /// (`src/services/orders/orders.js`): where the cost is known, Kinan's commission is [commissionPct] of the profit
  /// (price − cost, never below zero), and the net is profit − commission. Null when the cost is unknown — the
  /// server then takes its usual share of the sale price instead, which this preview does not guess.
  ({Money commission, Money net, int netPermille})? netFor(PriceOption o, Money price, num commissionPct) {
    final cost = o.kinanPrice ?? this.cost(o);
    if (cost == null || cost.minor <= 0 || price.minor <= 0 || !commissionPct.isFinite || commissionPct < 0) return null;
    final profit = price.minor - cost.minor;
    final (n, d) = _ratio(commissionPct);
    final commission = profit <= 0 ? 0 : _round(BigInt.from(profit) * n, d * BigInt.from(100));
    final net = profit - commission;
    return (
      commission: Money(commission, currency),
      net: Money(net, currency),
      netPermille: _round(BigInt.from(net) * BigInt.from(1000), BigInt.from(price.minor)),
    );
  }
}

(BigInt, BigInt) _ratio(num value) {
  final parts = value.toString().split('e');
  final digits = parts.first.split('.');
  final places = (digits.length == 2 ? digits.last.length : 0) - (parts.length == 2 ? int.parse(parts.last) : 0);
  final factor = BigInt.from(10).pow(places.abs());
  final n = BigInt.parse(digits.join());
  return places < 0 ? (n * factor, BigInt.one) : (n, factor);
}

// JavaScript Math.round resolves ties toward positive infinity, even for losses.
int _round(BigInt n, BigInt d) {
  final remainder = n % d;
  return (((n - remainder) ~/ d) + (remainder * BigInt.two >= d ? BigInt.one : BigInt.zero)).toInt();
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
