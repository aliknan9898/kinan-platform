// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/features/cart_checkout/domain/delivery_estimate.dart';
import 'package:kinan_shop/features/orders_tracking/data/order_tracking_repository_impl.dart';
import 'package:kinan_shop/features/orders_tracking/domain/order_tracking.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

void main() {
  test('tracking: consolidation group progress and parcels with EUB / SFC / 4PX codes', () async {
    final a = FakeAdapter(
      (o, _) => json(200, {
        'order_id': 'o1',
        'status': 'shipped',
        'status_label': 'On its way',
        'delivery_window': {'min_days': 7, 'max_days': 12, 'unit': 'business_days'},
        'consolidation': {'group_code': 'GRP-AB12', 'status': 'WAITING_PARCELS', 'parcels_expected': 3, 'parcels_arrived': 2},
        'shipments': [
          {'source': 'consolidated', 'carrier': 'SFC', 'carrier_name': 'SFC', 'tracking_number': 'SFC123456', 'url': null, 'events': []},
          {
            'source': 'direct',
            'carrier': '4PX',
            'tracking_number': '4PX000111',
            'url': 'https://track.example/4PX000111',
            'events': [
              {'at': 1700000000000, 'text': 'Departed', 'place': 'Shenzhen'},
              {'at': null, 'text': ''},
            ],
          },
          {'source': 'warehouse', 'carrier': 'EUB', 'tracking_number': 'LX123456789CN', 'url': 'http://insecure.example'},
          {'source': 'warehouse', 'carrier': 'OTHER', 'carrier_name': 'Royal Mail', 'tracking_number': 'RM1'},
          {'source': 'warehouse', 'carrier': 'SFC'},
        ],
      }),
    );
    final t = await OrderTrackingRepositoryImpl(kinanClient(a, token: 'tok')).tracking('o1');
    expect(a.calls.single.path, '/api/v1/orders/o1/tracking');
    expect(a.calls.single.headers['Authorization'], 'Bearer tok');
    expect(t.statusLabel, 'On its way');
    expect(t.window!.unit, DayUnit.businessDays);
    expect(
      (t.consolidation!.groupCode, t.consolidation!.status, t.consolidation!.fraction),
      ('GRP-AB12', ConsolidationStatus.waitingParcels, 2 / 3),
    );
    expect(t.shipments.map((s) => (s.source, s.carrier, s.trackingNumber)), [
      (ShipmentSource.consolidated, Carrier.sfc, 'SFC123456'),
      (ShipmentSource.direct, Carrier.fourPx, '4PX000111'),
      (ShipmentSource.warehouse, Carrier.eub, 'LX123456789CN'),
      (ShipmentSource.warehouse, null, 'RM1'),
    ], reason: 'a parcel without a number is dropped');
    expect(t.shipments[1].events.single.place, 'Shenzhen');
    expect(t.shipments[1].url, 'https://track.example/4PX000111');
    expect(t.shipments[2].url, isNull, reason: 'only https links open');
    expect(t.shipments[3].carrierName, 'Royal Mail');
  });

  test('no group yet / malformed group code → no consolidation; dispatched → full bar; foreign order → notFound', () async {
    OrderTracking d(Object? g) =>
        OrderTrackingRepositoryImpl.decode(JsonReader({'order_id': 'o', 'status': 'paid', 'consolidation': g, 'shipments': []}));
    expect(d(null).consolidation, isNull);
    expect(d({'group_code': 'grp-1', 'status': 'COLLECTING'}).consolidation, isNull);
    expect(d({'group_code': 'GRP-ZZ99', 'status': 'DISPATCHED', 'parcels_expected': 0}).consolidation!.fraction, 1);
    expect(d({'group_code': 'GRP-ZZ99', 'status': 'NEW_STATE'}).consolidation!.status, ConsolidationStatus.unknown);

    final a = FakeAdapter((o, _) => json(404, {'error': 'Order not found'}));
    await expectLater(
      OrderTrackingRepositoryImpl(kinanClient(a, token: 't')).tracking('other'),
      throwsA(isA<ApiException>().having((e) => e.kind, 'kind', ApiErrorKind.notFound)),
    );
  });
}
