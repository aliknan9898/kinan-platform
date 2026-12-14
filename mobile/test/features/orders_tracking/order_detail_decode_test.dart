// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';
import 'package:kinan_shop/features/orders_tracking/data/orders_repository_impl.dart';

void main() {
  test('order detail: major units to minor, empty strings dropped, no address tolerated', () {
    final d = OrdersRepositoryImpl.decodeDetail(
      JsonReader({
        'id': 'ord_1',
        'status': 'shipped',
        'currency': 'gbp',
        'subtotal': 10.5,
        'hold': true,
        'qc': {'photos': 2, 'revision': 42},
        'direct': [
          {
            'label': 'Sent',
            'items': ['Mug'],
          },
        ],
        'shipping_fee': null,
        'total': 10.5,
        'coupon_code': '',
        'lines': [
          {'title': 'Mug', 'props': '', 'qty': 1, 'price': 10.5, 'image': ''},
        ],
      }),
    );
    expect(d.subtotal.minor, 1050);
    expect(d.subtotal.currency, 'GBP');
    expect(d.shippingFee.minor, 0);
    expect(d.discount.minor, 0);
    expect(d.couponCode, isNull);
    expect(d.lines.single.option, isNull);
    expect(d.lines.single.imageUrl, isNull);
    expect(d.hold, isTrue);
    expect(d.inspection?.revision, 42);
    expect(d.direct.single.items.single, "Mug");
    expect(d.address, isNull);
    expect(d.cancellable, isFalse);
  });
}
