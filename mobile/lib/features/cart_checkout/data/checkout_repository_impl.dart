// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/cart_line.dart';
import '../domain/checkout.dart';

/// `POST /api/buyer/checkout {items[{listing_id, mp_sku_id, qty}], shipping_address, currency?}` + `Idempotency-Key`.
/// Amounts in the answer are major units of `currency` (the charge currency once the customer pays in EUR / GBP).
class CheckoutRepositoryImpl implements CheckoutRepository {
  CheckoutRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<PlacedOrder> placeOrder({
    required List<CartLine> lines,
    required ShippingAddress address,
    required String idempotencyKey,
    String? currency,
    String coupon = "",
  }) => _api.postObject(
    KinanPaths.checkout,
    {
      'items': [
        for (final l in lines) {'listing_id': l.listingId, 'mp_sku_id': l.mpSkuId, 'qty': l.qty},
      ],
      'shipping_address': address.toJson(),
      if (coupon.trim().isNotEmpty) 'coupon': coupon.trim(),
      if (currency != null && currency.isNotEmpty) 'currency': currency.toUpperCase(),
    },
    (r) => PlacedOrder(id: r.str('id'), status: r.str('status'), total: r.moneyFromMajor('total', r.str('currency'))),
    idempotencyKey: idempotencyKey,
  );
}
