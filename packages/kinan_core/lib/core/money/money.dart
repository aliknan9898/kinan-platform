// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// An amount in integer minor units of an ISO 4217 currency (USD, EUR and GBP all have 2 decimals). Never a double.
class Money {
  const Money(this.minor, this.currency);

  /// The backend's major-unit number (`12.5`) → `Money(1250, 'USD')`. Rounds half away from zero on the cent, like
  /// the backend's `Math.round(x * 100)` for the positive amounts it sends.
  factory Money.fromMajor(num major, String currency) => Money((major * 100).round(), currency.toUpperCase());

  static const supported = {'USD', 'EUR', 'GBP'};

  final int minor;
  final String currency;

  /// Exact decimal text without a currency symbol (`12.50`); formatting with symbols belongs to the UI.
  String get amountText {
    final sign = minor < 0 ? '-' : '';
    final v = minor.abs();
    return '$sign${v ~/ 100}.${(v % 100).toString().padLeft(2, '0')}';
  }

  Money operator +(Money other) {
    if (other.currency != currency) throw ArgumentError('Cannot add $currency and ${other.currency}');
    return Money(minor + other.minor, currency);
  }

  Money times(int qty) => Money(minor * qty, currency);

  @override
  bool operator ==(Object other) => other is Money && other.minor == minor && other.currency == currency;

  @override
  int get hashCode => Object.hash(minor, currency);

  @override
  String toString() => '$amountText $currency';
}

/// The shop's display rates (`GET /api/config/public` → `fx`): how many units of each currency one unit of the sale
/// currency costs. They are the same rates the customer is charged with, so a converted price matches the website.
class FxRates {
  const FxRates({required this.base, required this.rates, this.updatedAt});

  final String base;
  final Map<String, double> rates;
  final DateTime? updatedAt;

  bool supports(String currency) => currency.toUpperCase() == base || (rates[currency.toUpperCase()] ?? 0) > 0;

  /// The website's conversion, exactly: `Math.round(amount * rate * 100) / 100` on the major amount. A price in another
  /// currency than [base], or a currency without a rate, is returned unchanged (the backend never mixes them).
  Money convert(Money price, String to) {
    final target = to.toUpperCase();
    final rate = rates[target];
    if (price.currency != base || target == base || rate == null || rate <= 0) return price;
    return Money((price.minor / 100 * rate * 100).round(), target);
  }

  /// UK and Crown dependencies → GBP, Europe → EUR, elsewhere → USD (mirrors `fx.currencyFor` on the backend).
  static String currencyForCountry(String? countryCode) {
    final c = (countryCode ?? '').toUpperCase();
    if (const {'GB', 'GG', 'JE', 'IM', 'GI'}.contains(c)) return 'GBP';
    return _euroCountries.contains(c) ? 'EUR' : 'USD';
  }

  static const _euroCountries = {
    'AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES', //
    'AD', 'MC', 'SM', 'VA', 'ME', 'XK', 'SE', 'DK', 'PL', 'CZ', 'HU', 'RO', 'BG', 'NO', 'CH', 'IS', 'LI', 'AL', 'BA', 'MK', //
    'RS', 'MD',
  };
}
