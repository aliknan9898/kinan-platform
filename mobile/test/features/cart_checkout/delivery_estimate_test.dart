// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/cart_checkout/data/delivery_estimate_repository_impl.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/domain/delivery_estimate.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  test('estimate-shipping: DDP flags, window from the backend, fee in sale and display currency (guest)', () async {
    final a = FakeAdapter(
      (o, _) => json(200, {
        'country_code': 'GB',
        'currency': 'USD',
        'fee_minor': 1250,
        'import_fee_minor': 0,
        'taxes_included': true,
        'ddp': true,
        'display': {'currency': 'GBP', 'rate': 0.79, 'fee_minor': 988},
        'delivery_window': {'min_days': 7, 'max_days': 12, 'unit': 'business_days'},
        'groups': [],
        'note': null,
      }),
    );
    final e = await DeliveryEstimateRepositoryImpl(kinanClient(a))
        .estimate([CartLine(listingId: 'l1', mpSkuId: 'v_1', qty: 2)], countryCode: 'gb');
    expect(a.calls.single.path, '/api/v1/checkout/estimate-shipping');
    expect(a.calls.single.headers.containsKey('Authorization'), isFalse, reason: 'works signed out');
    expect(a.calls.single.data, {
      'items': [
        {'listing_id': 'l1', 'mp_sku_id': 'v_1', 'qty': 2},
      ],
      'country_code': 'GB',
    });
    expect(e.fee, const Money(1250, 'USD'));
    expect(e.displayFee, const Money(988, 'GBP'));
    expect(e.ddp, isTrue);
    expect(e.taxesIncluded, isTrue);
    expect((e.window!.minDays, e.window!.maxDays, e.window!.unit), (7, 12, DayUnit.businessDays));
  });

  test('no window when the backend has none or it is malformed; calendar days by default', () {
    DeliveryEstimate d(Object? w) => DeliveryEstimateRepositoryImpl.decode(
      JsonReader({'country_code': 'DE', 'currency': 'USD', 'fee_minor': 0, 'import_fee_minor': 300, 'ddp': true, 'delivery_window': w}),
    );
    expect(d(null).window, isNull);
    expect(d({'min_days': 12, 'max_days': 7}).window, isNull);
    expect(d({'min_days': 8, 'max_days': 14}).window!.unit, DayUnit.calendarDays);
    expect(d(null).displayFee, const Money(0, 'USD'), reason: 'no display block → sale currency');
    expect(d(null).importFee, const Money(300, 'USD'));
  });
}
