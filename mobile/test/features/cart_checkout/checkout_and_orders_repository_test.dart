// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/features/cart_checkout/data/checkout_repository_impl.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/domain/checkout.dart';
import 'package:kinan_shop/features/orders_tracking/data/orders_repository_impl.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  const address = ShippingAddress(
    name: ' Ada Lovelace ',
    phone: '+44 7700 900123',
    countryCode: 'gb',
    city: 'London',
    line1: '1 High Street',
    postalCode: 'SW1A 1AA',
  );

  test('checkout: items, address with ISO country, currency and the Idempotency-Key; total from the answer', () async {
    final adapter = FakeAdapter(
      (o, _) => json(200, {'id': 'o_42', 'status': 'pending_payment', 'currency': 'GBP', 'total': 59.9}),
    );
    final repo = CheckoutRepositoryImpl(kinanClient(adapter, token: 'tok'));
    final order = await repo.placeOrder(
      lines: const [CartLine(listingId: 'lst_1', mpSkuId: 'v_1', qty: 2)],
      address: address,
      idempotencyKey: 'key-12345678',
      currency: 'gbp',
    );
    final call = adapter.to('/api/buyer/checkout').single;
    expect(call.method, 'POST');
    expect(call.headers['Idempotency-Key'], 'key-12345678');
    expect(call.data, {
      'items': [
        {'listing_id': 'lst_1', 'mp_sku_id': 'v_1', 'qty': 2},
      ],
      'shipping_address': {
        'name': 'Ada Lovelace',
        'phone': '+44 7700 900123',
        'country_code': 'GB',
        'city': 'London',
        'line1': '1 High Street',
        'postal_code': 'SW1A 1AA',
      },
      'currency': 'GBP',
    });
    expect(order.id, 'o_42');
    expect(order.awaitingPayment, isTrue);
    expect(order.total, const Money(5990, 'GBP'));
  });

  test('address completeness covers every field the backend requires', () {
    expect(address.isComplete, isTrue);
    const missing = ShippingAddress(name: 'A', phone: '', countryCode: 'GB', city: 'X', line1: 'Y');
    expect(missing.isComplete, isFalse);
  });

  test('orders: the JSON array becomes summaries with item counts, first title and Money total', () async {
    final adapter = FakeAdapter(
      (o, _) => json(200, [
        {
          'id': 'o_2',
          'status': 'shipped',
          'status_label': 'Shipped',
          'currency': 'EUR',
          'total': 120,
          'created_at': 1767225600000,
          'lines': [
            {'title': 'Lamp', 'qty': 2, 'image': 'https://img/l.jpg'},
            {'title': 'Mug', 'qty': 1},
          ],
        },
        'not an order',
      ]),
    );
    final orders = await OrdersRepositoryImpl(kinanClient(adapter, token: 'tok')).list();
    expect(adapter.calls.single.path, '/api/buyer/orders');
    expect(orders, hasLength(1));
    final o = orders.single;
    expect(o.total, const Money(12000, 'EUR'));
    expect(o.itemCount, 3);
    expect(o.firstTitle, 'Lamp');
    expect(o.imageUrl, 'https://img/l.jpg');
    expect(o.placedAt, DateTime.utc(2026));
  });

  test('orders: an object where a list is expected is a BAD_RESPONSE, never a crash', () async {
    final repo = OrdersRepositoryImpl(kinanClient(FakeAdapter((o, _) => json(200, {'items': <Object>[]})), token: 'tok'));
    await expectLater(repo.list(), throwsA(isA<ApiException>().having((e) => e.code, 'code', 'BAD_RESPONSE')));
  });
}
