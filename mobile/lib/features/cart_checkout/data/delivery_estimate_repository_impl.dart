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
      groups: [
        for (final g in r.objects('groups'))
          DeliveryGroup(
            direct: g.strOrNull('kind') == 'direct',
            lineIndexes: [
              for (final i in (g.json['line_indexes'] as List?) ?? const <Object?>[])
                if (i is int) i,
            ],
            minDays: g.intOrNull('min_days'),
            maxDays: g.intOrNull('max_days'),
          ),
      ],
    );
  }

  static const _blocks = {
    'unavailable': LineBlock.unavailable,
    'over_limit': LineBlock.overLimit,
    'pending_verification': LineBlock.pendingVerification,
    'out_of_stock': LineBlock.outOfStock,
    'market_not_open': LineBlock.marketNotOpen,
    'variant_not_found': LineBlock.variantNotFound,
  };

  @override
  Future<Map<String, LineBlock>> blockedLines(List<CartLine> lines, {required String countryCode}) => _api.postObject(
    KinanPaths.cartCheck,
    {
      'country': countryCode.toUpperCase(),
      'items': [
        for (final l in lines) {'listing_id': l.listingId, 'mp_sku_id': l.mpSkuId, 'qty': l.qty},
      ],
    },
    (r) {
      final out = <String, LineBlock>{};
      for (final x in r.objects('lines')) {
        if (x.flag('ok')) continue;
        final block = _blocks[x.strOrNull('reason')];
        final id = x.strOrNull('listing_id');
        final sku = x.strOrNull('mp_sku_id');
        if (block != null && id != null && sku != null) out['$id|$sku'] = block;
      }
      return out;
    },
  );
}
