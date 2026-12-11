// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/deep_link/app_route.dart';
import 'package:kinan_shop/core/deep_link/deep_link_parser.dart';

void main() {
  const p = DeepLinkParser();
  AppRoute? u(String s) => p.parseUri(Uri.parse(s));

  test('Universal Links / App Links: only kinan.shop over https, only the claimed paths', () {
    expect(u('https://kinan.shop/p/lst_123'), const ProductRoute('lst_123'));
    expect(u('https://www.kinan.shop/s/sel_9'), const ShopRoute('sel_9'));
    expect(u('https://kinan.shop/orders/ord_42'), const OrderRoute('ord_42'));
    expect(u('https://kinan.shop/shop'), const HomeRoute());
    expect(u('https://kinan.shop/'), const HomeRoute());
    expect(u('https://kinan.shop/#/orders/ord_1'), const OrderRoute('ord_1'));
    expect(u('/#/p/lst_5'), const ProductRoute('lst_5'));
  });

  test('anything else is refused (no open redirect, no arbitrary screen)', () {
    for (final bad in [
      'http://kinan.shop/p/x',
      'https://evil.example/p/x',
      'https://kinan.shop.evil.example/p/x',
      'https://user:pw@kinan.shop/p/x',
      'https://kinan.shop:8443/p/x',
      'kinan://orders/1',
      'javascript:alert(1)',
      'https://kinan.shop/admin',
      'https://kinan.shop/p/../../etc',
      'https://kinan.shop/p/a/b',
      'https://kinan.shop/p/%3Cscript%3E',
      '//evil.example/p/x',
    ]) {
      expect(u(bad), isNull, reason: bad);
    }
  });

  test('notification taps: consolidation group, DDP tracking (EUB / SFC / 4PX), return / refund', () {
    expect(
      p.parseNotification({'kind': 'group', 'group_code': 'GRP-7KQ2XZ', 'order_id': 'ord_1'}),
      const ConsolidationGroupRoute('GRP-7KQ2XZ', orderId: 'ord_1'),
    );
    expect(
      p.parseNotification({'kind': 'tracking', 'order_id': 'ord_1', 'carrier': 'sfc', 'tracking_number': 'SFC1234567GB'}),
      const ShipmentTrackingRoute(orderId: 'ord_1', carrier: Carrier.sfc, trackingNumber: 'SFC1234567GB'),
    );
    expect(
      p.parseNotification({'kind': 'tracking', 'order_id': 'o2', 'carrier': '4PX'}),
      const ShipmentTrackingRoute(orderId: 'o2', carrier: Carrier.fourPx),
    );
    expect(
      p.parseNotification({'kind': 'tracking', 'order_id': 'o3', 'carrier': 'EUB'}),
      const ShipmentTrackingRoute(orderId: 'o3', carrier: Carrier.eub),
    );
    expect(
      p.parseNotification({'kind': 'rma', 'rma_code': 'rma-1a2b3c4d', 'order_id': 'o4'}),
      const ReturnRoute('RMA-1A2B3C4D', orderId: 'o4'),
    );
    expect(p.parseNotification({'kind': 'order', 'order_id': 'o5'}), const OrderRoute('o5'));
    expect(p.parseNotification({'kind': 'product', 'listing_id': 'lst_9'}), const ProductRoute('lst_9'));
  });

  test('malformed values fall back safely: unknown carrier dropped, bad code → the order, nothing usable → url / null', () {
    expect(
      p.parseNotification({'kind': 'tracking', 'order_id': 'o1', 'carrier': 'DHL', 'tracking_number': '<x>'}),
      const ShipmentTrackingRoute(orderId: 'o1'),
    );
    expect(p.parseNotification({'kind': 'group', 'group_code': 'GRP-x; drop', 'order_id': 'o1'}), const OrderRoute('o1'));
    expect(p.parseNotification({'kind': 'rma', 'rma_code': 'RMA-NOTHEX!!'}), isNull);
    expect(p.parseNotification({'kind': 'home', 'url': '/#/orders/o7'}), const OrderRoute('o7'));
    expect(p.parseNotification({'url': 'https://evil.example/p/x'}), isNull);
    expect(p.parseNotification({}), isNull);
    expect(p.parseNotification({'kind': 'tracking'}), isNull, reason: 'tracking needs an order');
  });

  test('order-related routes need a session; catalogue routes do not (guest browsing)', () {
    expect(const ProductRoute('x').requiresSignIn, isFalse);
    expect(const ShopRoute('x').requiresSignIn, isFalse);
    for (final r in [
      const OrderRoute('o'),
      const ConsolidationGroupRoute('GRP-AAAA'),
      const ShipmentTrackingRoute(orderId: 'o'),
      const ReturnRoute('RMA-00000000'),
    ]) {
      expect(r.requiresSignIn, isTrue);
    }
  });
}
