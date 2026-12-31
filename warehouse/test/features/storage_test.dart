// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/warehouse_test_app.dart';

Future<void> tapKey(WidgetTester t, String key) async {
  await t.ensureVisible(find.byKey(Key(key)));
  await t.pumpAndSettle();
  await t.tap(find.byKey(Key(key)));
  await t.pumpAndSettle();
}

Future<void> choose(WidgetTester t, String key, String label) async {
  await tapKey(t, key);
  await t.tap(find.text(label).last);
  await t.pumpAndSettle();
}

Future<void> type(WidgetTester t, String key, String text) => t.enterText(find.byKey(Key(key)).last, text);

Future<WarehouseTestApp> open(WidgetTester t, Warehouse wh, [String? tab]) async {
  final app = WarehouseTestApp(wh.call);
  await app.pump(t);
  if (tab != null) await tapKey(t, 'queue.tab.$tab');
  return app;
}

void main() {
  group('customer storage', () {
    testWidgets('two free parcels go into one box, after the question', (t) async {
      final app = await open(t, Warehouse(), 'storage');
      final calls = app.adapter.to('/api/warehouse/storage/combine');
      await tapKey(t, 'stored.s1.pick');
      await tapKey(t, 'storage.u1:cn.combine');
      expect(find.text('Choose at least 2 parcels'), findsOneWidget);
      await tapKey(t, 'stored.s2.pick');
      await tapKey(t, 'storage.u1:cn.combine');
      expect(find.text('Weight must be in grams, between 1 and 70000 g'), findsOneWidget);
      await type(t, 'storage.u1:cn.weight', '1200');
      await type(t, 'storage.u1:cn.location', 'S-9');
      await tapKey(t, 'storage.u1:cn.combine');
      await tapKey(t, 'confirm.no');
      expect(calls, isEmpty);
      await tapKey(t, 'storage.u1:cn.combine');
      await tapKey(t, 'confirm.yes');
      expect(calls.single.data, {
        'parcel_ids': ['s1', 's2'],
        'weight_g': 1200,
        'location': 'S-9',
      });
      expect(app.adapter.to('/api/warehouse/overview'), hasLength(2));
    });

    testWidgets('a parcel held by a booking or a service cannot be chosen, measured or sent', (t) async {
      await open(t, Warehouse(), 'storage');
      for (final id in ['s3', 's4', 's5']) {
        expect(t.widget<Checkbox>(find.byKey(Key('stored.$id.pick'))).onChanged, isNull);
        expect(find.byKey(Key('stored.$id.measure')), findsNothing);
        expect(find.byKey(Key('stored.$id.sent')), findsNothing);
      }
      expect(find.text('Waiting for the customer to pay'), findsOneWidget);
      expect(find.byKey(const Key('stored.s4.handed')), findsNothing);
    });

    testWidgets('Kinan packaging fills in its size; the size is sent', (t) async {
      final app = await open(t, Warehouse(), 'storage');
      await tapKey(t, 'stored.s1.measure');
      await tapKey(t, 'measure.save');
      expect(find.text('Each side must be above 0 and up to 270 cm'), findsOneWidget);
      await choose(t, 'measure.packaging', 'Box 30 × 20 × 10 cm');
      await type(t, 'measure.weight', '640');
      await tapKey(t, 'measure.save');
      expect(app.adapter.to('/api/warehouse/storage/s1/measure').single.data, {
        'packaging': 'box_s',
        'weight_g': 640,
        'length_cm': 30,
        'width_cm': 20,
        'height_cm': 10,
      });
    });

    testWidgets('packaging must be chosen when the owner requires it', (t) async {
      final wh = Warehouse()..overview['repack_required'] = true;
      final app = await open(t, wh, 'storage');
      await tapKey(t, 'stored.s1.measure');
      for (final side in ['length', 'width', 'height']) {
        await type(t, 'measure.$side', '20');
      }
      await tapKey(t, 'measure.save');
      expect(find.text('Repack this parcel in Kinan packaging, then choose its size'), findsOneWidget);
      expect(app.adapter.to('/api/warehouse/storage/s1/measure'), isEmpty);
    });

    testWidgets('a parcel that left is recorded with its carrier and tracking', (t) async {
      final app = await open(t, Warehouse(), 'storage');
      await tapKey(t, 'stored.s1.sent');
      await tapKey(t, 'sent.save');
      expect(app.adapter.to('/api/warehouse/storage/s1/sent'), isEmpty);
      await t.enterText(find.byKey(const Key('tracking.input')).last, 'RR123MT');
      await tapKey(t, 'sent.save');
      expect(app.adapter.to('/api/warehouse/storage/s1/sent').single.data, {'carrier': 'MaltaPost', 'tracking': 'RR123MT'});
    });

    testWidgets('a booked parcel: print its label, then hand it over after the question', (t) async {
      final app = await open(t, Warehouse(), 'storage');
      await tapKey(t, 'stored.s3.label');
      expect(app.shared, ['label-DHL321.pdf']);
      await tapKey(t, 'stored.s3.handed');
      await tapKey(t, 'confirm.no');
      expect(app.adapter.to('/api/warehouse/storage/s3/handover'), isEmpty);
      await tapKey(t, 'stored.s3.handed');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/storage/s3/handover'), hasLength(1));
    });

    testWidgets('a refusal from the server stays on the card', (t) async {
      final wh = Warehouse();
      final app = WarehouseTestApp(
        (o, n) => o.uri.path.endsWith('/sent') ? json(409, {'error': 'This parcel is no longer in storage'}) : wh.call(o, n),
      );
      await app.pump(t);
      await tapKey(t, 'queue.tab.storage');
      await tapKey(t, 'stored.s1.sent');
      await t.enterText(find.byKey(const Key('tracking.input')).last, 'RR1');
      await tapKey(t, 'sent.save');
      expect(find.text('This parcel is no longer in storage'), findsOneWidget);
    });
  });

  group('customer services', () {
    testWidgets('inspection photos are replaced, at most 6', (t) async {
      final app = await open(t, Warehouse(), 'services');
      expect(find.text('The photo is dark'), findsOneWidget);
      await tapKey(t, 'service.job1.photos');
      app.photos.gallery = 7;
      await tapKey(t, 'inspection.gallery');
      expect(find.text('Up to 6 photos'), findsOneWidget);
      app.photos.gallery = 1;
      await tapKey(t, 'inspection.gallery');
      await tapKey(t, 'inspection.send');
      expect((app.adapter.to('/api/warehouse/services/job1/photos').single.data! as Map)['images'], isNotEmpty);
    });

    testWidgets('a paid combine is finished with the weight of the box; a cancelled one waits', (t) async {
      final app = await open(t, Warehouse(), 'services');
      expect(find.byKey(const Key('service.job3.combine')), findsNothing);
      expect(find.text('The customer asked to cancel. Wait for the office'), findsOneWidget);
      await type(t, 'service.job2.weight', '1500');
      await tapKey(t, 'service.job2.combine');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/services/job2/combine').single.data, {'weight_g': 1500, 'location': ''});
    });
  });

  group('import duty', () {
    testWidgets('“Kinan pays” is asked twice before the customer reads it', (t) async {
      final app = await open(t, Warehouse(), 'shipments');
      final calls = app.adapter.to('/api/warehouse/shipments/shp_1/duties');
      await choose(t, 'shipment.shp_1.duty', 'Kinan pays');
      await tapKey(t, 'confirm.no');
      expect(calls, isEmpty);
      await choose(t, 'shipment.shp_1.duty', 'Kinan pays');
      await tapKey(t, 'confirm.yes');
      expect(calls.single.data, {'duties_paid_by': 'kinan'});
    });

    testWidgets('it goes with a parcel shipped by hand', (t) async {
      final app = await open(t, Warehouse());
      await tapKey(t, 'count.ready_orders');
      await tapKey(t, 'order.mko_order0001.ship');
      await choose(t, 'ship.duty', 'The customer pays');
      await t.enterText(find.byKey(const Key('tracking.input')).last, 'DHL777');
      await tapKey(t, 'ship.submit');
      expect((app.adapter.to('/api/warehouse/orders/mko_order0001/ship').single.data! as Map)['duties_paid_by'], 'customer');
    });
  });

  testWidgets('an unclear label purchase blocks another until staff checked with the courier', (t) async {
    final wh = Warehouse();
    ((wh.overview['orders']! as List).first as Map)['label_purchase'] = {'state': 'unclear', 'carrier': 'DHL Express', 'tracking': null};
    final app = await open(t, wh);
    await tapKey(t, 'count.ready_orders');
    await tapKey(t, 'order.mko_order0001.ship');
    expect(find.text('The last label purchase had no clear answer'), findsOneWidget);
    await tapKey(t, 'ship.rates');
    expect(app.adapter.to('/api/warehouse/orders/mko_order0001/rates'), isEmpty);
    await tapKey(t, 'ship.notBooked');
    await tapKey(t, 'confirm.yes');
    expect(app.adapter.to('/api/warehouse/orders/mko_order0001/label/not-booked'), hasLength(1));
    expect(find.byKey(const Key('ship.purchase')), findsNothing);
    await tapKey(t, 'ship.rates');
    expect(app.adapter.to('/api/warehouse/orders/mko_order0001/rates'), hasLength(1));
  });

  testWidgets('the chosen warehouse goes with every parcel; one without an address cannot be chosen', (t) async {
    final wh = Warehouse()
      ..addresses = {
        'warehouses': [
          {'key': 'cn', 'name': 'Guangzhou', 'recipient': 'Kinan', 'line1': '1 Test Road', 'city': 'Guangzhou', 'country': 'CN'},
        ],
        'pending': [
          {'name': 'Dubai', 'city': 'Dubai', 'country': 'AE'},
        ],
      };
    final app = await open(t, wh);
    expect(find.text('Kinan, 1 Test Road, Guangzhou, CN'), findsOneWidget);
    expect(find.text('Street address not added yet: do not send parcels here'), findsOneWidget);
    await choose(t, 'receive.warehouse', 'Guangzhou');
    for (final n in [1, 2]) {
      await t.enterText(find.byKey(const Key('tracking.input')).first, 'SF$n');
      await tapKey(t, 'receive.submit');
    }
    expect([for (final c in app.adapter.to('/api/warehouse/receive')) (c.data! as Map)['warehouse']], ['cn', 'cn']);
  });
}
