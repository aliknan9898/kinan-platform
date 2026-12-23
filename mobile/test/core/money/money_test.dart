// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/catalog/domain/product.dart';

void main() {
  const fx = FxRates(base: 'USD', rates: {'USD': 1, 'EUR': 0.9213, 'GBP': 0.7911});

  test('Money: minor units, exact text, no mixing of currencies', () {
    expect(Money.fromMajor(12.5, 'usd'), const Money(1250, 'USD'));
    expect(Money.fromMajor(19.99, 'USD').minor, 1999);
    expect(const Money(1205, 'GBP').amountText, '12.05');
    expect(const Money(-5, 'GBP').amountText, '-0.05');
    expect(const Money(500, 'EUR').times(3) + const Money(1, 'EUR'), const Money(1501, 'EUR'));
    expect(() => const Money(1, 'EUR') + const Money(1, 'GBP'), throwsArgumentError);
  });

  test('FxRates.convert reproduces the website formula Math.round(n * r * 100) / 100', () {
    // Reference values computed with the website's JavaScript formula for these inputs.
    double js(double n, double r) => (n * r * 100).roundToDouble() / 100;
    for (final price in [0.99, 1.0, 9.99, 12.5, 19.99, 49.95, 123.45, 999.99]) {
      for (final cur in ['EUR', 'GBP']) {
        final got = fx.convert(Money.fromMajor(price, 'USD'), cur);
        expect(got.currency, cur);
        expect(got.minor, (js(price, fx.rates[cur]!) * 100).round(), reason: '$price $cur');
      }
    }
    expect(fx.convert(const Money(1000, 'USD'), 'USD'), const Money(1000, 'USD'));
    expect(fx.convert(const Money(1000, 'USD'), 'JPY'), const Money(1000, 'USD'), reason: 'no rate → unchanged');
    expect(fx.convert(const Money(1000, 'EUR'), 'GBP'), const Money(1000, 'EUR'), reason: 'only sale-currency prices are converted');
  });

  test('display currency: UK → GBP, Europe → EUR, elsewhere USD; a valid choice wins', () {
    expect(FxRates.currencyForCountry('GB'), 'GBP');
    expect(FxRates.currencyForCountry('je'), 'GBP');
    expect(FxRates.currencyForCountry('DE'), 'EUR');
    expect(FxRates.currencyForCountry('NO'), 'EUR');
    expect(FxRates.currencyForCountry('AE'), 'USD');
    expect(FxRates.currencyForCountry(null), 'USD');
    expect(DisplayPrices.forCountry(fx, 'DE').currency, 'EUR');
    expect(DisplayPrices.forCountry(fx, 'DE', chosen: 'gbp').currency, 'GBP');
    expect(DisplayPrices.forCountry(fx, 'DE', chosen: 'JPY').currency, 'EUR');
    expect(
      DisplayPrices.forCountry(const FxRates(base: 'USD', rates: {}), 'GB').currency,
      'USD',
      reason: 'rates missing → sale currency',
    );
    expect(DisplayPrices.forCountry(fx, 'GB').show(const Money(1000, 'USD')), const Money(791, 'GBP'));
  });
}
