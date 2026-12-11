// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/kinan_api_client.dart';
import '../domain/cart_line.dart';
import '../domain/delivery_estimate.dart';

/// `POST v1/checkout/estimate-shipping {items, country_code, currency?}` — public. Amounts arrive in minor units.
class DeliveryEstimateRepositoryImpl implements DeliveryEstimateRepository {
  DeliveryEstimateRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<DeliveryEstimate> estimate(List<CartLine> lines, {required String countryCode, String? currency}) =>
      _api.postObject(KinanPaths.estimateShipping, {
        'items': [
          for (final l in lines) {'listing_id': l.listingId, 'mp_sku_id': l.mpSkuId, 'qty': l.qty},
        ],
        'country_code': countryCode.toUpperCase(),
        if (currency != null) 'currency': currency.toUpperCase(),
      }, decode);

  static DeliveryEstimate decode(JsonReader r) {
    final cur = r.str('currency');
    final display = r.objOrNull('display');
    final w = r.objOrNull('delivery_window');
    final min = w?.intOrNull('min_days');
    final max = w?.intOrNull('max_days');
    return DeliveryEstimate(
      countryCode: r.str('country_code'),
      fee: r.money('fee_minor', cur),
      displayFee: display == null ? r.money('fee_minor', cur) : display.money('fee_minor', display.str('currency')),
      importFee: r.money('import_fee_minor', cur),
      ddp: r.flag('ddp'),
      taxesIncluded: r.flag('taxes_included'),
      window: min != null && max != null && min > 0 && max >= min
          ? DeliveryWindow(min, max, w!.strOrNull('unit') == 'business_days' ? DayUnit.businessDays : DayUnit.calendarDays)
          : null,
      note: r.strOrNull('note'),
    );
  }
}
