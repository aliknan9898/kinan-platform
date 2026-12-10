// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'cart_line.dart';

/// Delivered-duty-paid (DDP) shipping for a cart to a country. Works for guests (no sign-in needed).
class ShippingQuote {
  const ShippingQuote({required this.feeMinor, required this.currency, required this.countryCode, this.days, this.importFeeMinor = 0});

  /// Total delivery charge including import duty / VAT handled by KINAN, in minor units of [currency].
  final int feeMinor;
  final String currency;
  final String countryCode;

  /// Estimated delivery time as the backend words it ("7–12"), when known.
  final String? days;
  final int importFeeMinor;
}

abstract interface class ShippingQuoteRepository {
  /// [currency] is the store currency from `GET config/public` (the backend quotes in it).
  Future<ShippingQuote> quote(List<CartLine> lines, {required String countryCode, required String currency});
}
