// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/money/money.dart';
import 'package:kinan_seller/features/products/domain/product_prices.dart';

void main() {
  ProductPrices prices(PriceOption o) =>
      ProductPrices(id: 'p', title: 'T', status: 'active', source: 'manual', currency: 'GBP', options: [o], cnyRate: 7.2);

  test('commission is a share of the profit and the net matches the server ledger', () {
    const o = PriceOption(skuId: 's', label: null, price: Money(4900, 'GBP'), kinanPrice: Money(2600, 'GBP'));
    final n = prices(o).netFor(o, const Money(4900, 'GBP'), 20)!;
    expect(n.commission, const Money(460, 'GBP')); // 20% of £23.00
    expect(n.net, const Money(1840, 'GBP'));
    expect(n.netPermille, 376); // 37.6%
  });

  test('a price under cost: no commission, the loss is shown as it is', () {
    const o = PriceOption(skuId: 's', label: null, price: Money(2000, 'GBP'), kinanPrice: Money(2600, 'GBP'));
    final n = prices(o).netFor(o, const Money(2000, 'GBP'), 20)!;
    expect(n.commission, const Money(0, 'GBP'));
    expect(n.net, const Money(-600, 'GBP'));
    expect(n.netPermille, -300);
  });

  test('unknown cost: no preview (the server then charges a share of the sale price instead)', () {
    const o = PriceOption(skuId: 's', label: null, price: Money(4900, 'GBP'));
    expect(prices(o).netFor(o, const Money(4900, 'GBP'), 20), isNull);
  });
}
