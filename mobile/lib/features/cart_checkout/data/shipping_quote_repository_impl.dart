// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/api_client.dart';
import '../domain/cart_line.dart';
import '../domain/shipping_quote.dart';

/// `POST shipping/quote {items, country_code}` — public (guests included). The backend answers in the store
/// currency's major units (`fee: 12.5`); the app converts to integer minor units at this boundary.
class ShippingQuoteRepositoryImpl implements ShippingQuoteRepository {
  ShippingQuoteRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<ShippingQuote> quote(List<CartLine> lines, {required String countryCode, required String currency}) async {
    final r = await _api.post<Map<String, dynamic>>(
      'shipping/quote',
      data: {
        'items': lines.map((l) => {'listing_id': l.listingId, 'mp_sku_id': l.mpSkuId, 'qty': l.qty}).toList(),
        'country_code': countryCode.toUpperCase(),
      },
    );
    final days = r['days'];
    return ShippingQuote(
      feeMinor: toMinorUnits(r['fee']),
      importFeeMinor: toMinorUnits(r['import_fee']),
      currency: currency.toUpperCase(),
      countryCode: r['country_code'] is String ? r['country_code'] as String : countryCode.toUpperCase(),
      days: days == null || '$days'.isEmpty ? null : '$days',
    );
  }
}

/// 12.5 → 1250. Non-numbers → 0. Rounds half away from zero on the cent (the backend already rounds to cents).
int toMinorUnits(Object? major) => major is num ? (major * 100).round() : 0;
