// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import 'cart_line.dart';

/// Delivery address as `POST /api/buyer/checkout` expects it (`shipping_address`).
class ShippingAddress {
  const ShippingAddress({
    required this.name,
    required this.phone,
    required this.countryCode,
    required this.city,
    required this.line1,
    this.line2 = '',
    this.state = '',
    this.postalCode = '',
  });

  final String name;
  final String phone;

  /// ISO 3166-1 alpha-2, e.g. `GB`.
  final String countryCode;
  final String city;
  final String line1;
  final String line2, state;
  final String postalCode;

  /// Every required field is filled in.
  bool get isComplete => [name, phone, countryCode, city, line1].every((v) => v.trim().isNotEmpty);

  Map<String, dynamic> toJson() => {
    'name': name.trim(),
    'phone': phone.trim(),
    'country_code': countryCode.trim().toUpperCase(),
    'city': city.trim(),
    if (state.trim().isNotEmpty) 'state': state.trim(),
    'line1': line1.trim(),
    if (line2.trim().isNotEmpty) 'line2': line2.trim(),
    if (postalCode.trim().isNotEmpty) 'postal_code': postalCode.trim(),
  };
}

/// The order the backend created. [total] is the amount the card is charged — never a number computed in the app.
class PlacedOrder {
  const PlacedOrder({required this.id, required this.status, required this.total});
  final String id;
  final String status;
  final Money total;

  bool get awaitingPayment => status == 'pending_payment';
}

abstract interface class CheckoutRepository {
  /// Creates the order. The same [idempotencyKey] for the same cart and address returns the same order (no second
  /// order or charge); [currency] is the display currency the customer pays in (EUR / GBP), when supported.
  Future<PlacedOrder> placeOrder({
    required List<CartLine> lines,
    required ShippingAddress address,
    required String idempotencyKey,
    String? currency,
    String coupon = "",
  });
}
