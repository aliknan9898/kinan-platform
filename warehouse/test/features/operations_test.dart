// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:dio/dio.dart';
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

Future<void> type(WidgetTester t, String key, String text) => t.enterText(find.byKey(Key(key)).first, text);

String textOf(WidgetTester t, String key) => t.widget<Text>(find.byKey(Key(key))).data!;

void main() {
  group('receive', () {
    testWidgets('sends the parcel and reads back what to do next', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await type(t, 'tracking.input', 'SF100200300');
      await type(t, 'receive.location', 'A-01');
      await type(t, 'receive.weight', '٨٥٠');
      await tapKey(t, 'receive.submit');
      expect(app.adapter.to('/api/warehouse/receive').single.data, {
        'tracking': 'SF100200300',
        'kinan_id': '',
        'location': 'A-01',
        'warehouse': '',
        'weight_g': 850,
        'qc': 'pass',
        'update': false,
      });
      expect(find.text('Received'), findsWidgets);
      expect(find.text('Next: All parcels are here: pack and ship the order'), findsOneWidget);
      expect(find.text('SF100200300'), findsNWidgets(2), reason: 'the result and the expected queue; the field is cleared');
      expect(app.adapter.to('/api/warehouse/overview'), hasLength(2), reason: 'refreshed after receiving');
    });

    testWidgets('no tracking number or an impossible weight is refused before any request', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await tapKey(t, 'receive.submit');
      expect(find.text('Enter or scan the tracking number'), findsOneWidget);
      await type(t, 'tracking.input', 'SF1');
      await type(t, 'receive.weight', '70001');
      await tapKey(t, 'receive.submit');
      expect(find.text('Weight must be in grams, between 1 and 70000 g'), findsOneWidget);
      expect(app.adapter.to('/api/warehouse/receive'), isEmpty);
    });

    testWidgets('a very small weight is confirmed first (kg typed as grams)', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await type(t, 'tracking.input', 'SF1');
      await type(t, 'receive.weight', '2');
      await tapKey(t, 'receive.submit');
      await tapKey(t, 'confirm.no');
      expect(app.adapter.to('/api/warehouse/receive'), isEmpty);
      await tapKey(t, 'receive.submit');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/receive'), hasLength(1));
    });

    testWidgets('a second scan offers to update or to keep the first one', (t) async {
      final wh = Warehouse()..receive = receiveAnswer(duplicate: true);
      final app = WarehouseTestApp(wh.call);
      await app.pump(t);
      await type(t, 'tracking.input', 'SF100200300');
      await tapKey(t, 'receive.submit');
      expect(find.text('Already received'), findsOneWidget);
      wh.receive = receiveAnswer(updated: true);
      await tapKey(t, 'receive.update');
      final calls = app.adapter.to('/api/warehouse/receive').toList();
      expect([for (final c in calls) (c.data! as Map)['update']], [false, true]);
      expect(find.text('Updated'), findsOneWidget);
    });

    testWidgets('unknown, customer and failed parcels have their own headings', (t) async {
      final wh = Warehouse();
      final app = WarehouseTestApp(wh.call);
      await app.pump(t);
      for (final (answer, heading) in [
        (receiveAnswer(matched: false), 'Unknown parcel — recorded for manual matching'),
        (receiveAnswer(matched: false, customer: {'kinan_id': 'KN1234', 'name': 'Rob'}), 'Customer parcel received'),
        (receiveAnswer(status: 'qc_failed'), 'Recorded with QC failure'),
      ]) {
        wh.receive = answer;
        await type(t, 'tracking.input', 'SF100200300');
        await tapKey(t, 'receive.submit');
        expect(find.text(heading), findsOneWidget);
      }
    });

    testWidgets('the camera fills the tracking number', (t) async {
      final app = WarehouseTestApp(Warehouse().call)..scanned = 'JD0099887766';
      await app.pump(t);
      await tapKey(t, 'tracking.scan');
      expect(find.widgetWithText(TextField, 'JD0099887766'), findsOneWidget);
    });

    testWidgets('a lost connection says so and keeps what was typed', (t) async {
      final wh = Warehouse();
      final app = WarehouseTestApp(wh.call);
      await app.pump(t);
      await type(t, 'tracking.input', 'SF100200300');
      wh.down = true;
      await tapKey(t, 'receive.submit');
      expect(find.byKey(const Key('receive.error')), findsOneWidget);
      expect(find.widgetWithText(TextField, 'SF100200300'), findsOneWidget);
    });
  });

  group('queues', () {
    testWidgets('a counter opens its queue with its filter', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      expect(textOf(t, 'queue.count'), '1 / 1');
      await tapKey(t, 'count.qc_failed');
      expect(textOf(t, 'queue.count'), '1 / 3');
      expect(find.text('YT666'), findsOneWidget);
      await tapKey(t, 'count.ready_orders');
      expect(textOf(t, 'queue.count'), '1 / 3', reason: 'only orders that can ship');
      await tapKey(t, 'queue.clear');
      expect(textOf(t, 'queue.count'), '3 / 3');
    });

    testWidgets('search looks at every word and says when nothing matches', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await tapKey(t, 'queue.tab.stock');
      await type(t, 'queue.search', 'blue yt555');
      await t.pumpAndSettle();
      expect(textOf(t, 'queue.count'), '1 / 3');
      await type(t, 'queue.search', 'nothing');
      await t.pumpAndSettle();
      expect(find.text('No records match these filters'), findsOneWidget);
    });

    testWidgets('an unmatched parcel is linked to an order', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await tapKey(t, 'count.unmatched');
      await type(t, 'link.p4.order', 'mko_order0003');
      await tapKey(t, 'link.p4.go');
      expect(app.adapter.to('/api/warehouse/parcels/p4/assign').single.data, {'order_id': 'mko_order0003'});
    });

    testWidgets('delivery is confirmed only after the question; the label opens the courier page', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await tapKey(t, 'count.in_transit');
      await tapKey(t, 'shipment.shp_1.track');
      await tapKey(t, 'shipment.shp_1.label');
      expect([for (final u in app.external) u.host], ['www.dhl.com', 'labels.example.test']);
      await tapKey(t, 'shipment.shp_1.delivered');
      await tapKey(t, 'confirm.no');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0009/delivered'), isEmpty);
      await tapKey(t, 'shipment.shp_1.delivered');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0009/delivered'), hasLength(1));
    });

    testWidgets('a failed refresh keeps the last data on screen', (t) async {
      final wh = Warehouse();
      final app = WarehouseTestApp(wh.call);
      await app.pump(t);
      wh.down = true;
      await tapKey(t, 'overview.refresh');
      expect(textOf(t, 'overview.status'), 'Could not refresh warehouse data. Try again.');
      expect(find.text('SF100200300'), findsOneWidget);
    });
  });

  group('ship', () {
    Future<WarehouseTestApp> open(WidgetTester t, Warehouse wh) async {
      final app = WarehouseTestApp(wh.call);
      await app.pump(t);
      await tapKey(t, 'count.ready_orders');
      await tapKey(t, 'order.mko_order0001.ship');
      return app;
    }

    testWidgets('by hand: courier, tracking, cost and the orders in the same box', (t) async {
      final app = await open(t, Warehouse());
      await type(t, 'ship.cost', '١٢٫٥');
      await t.enterText(find.byKey(const Key('tracking.input')).last, 'DHL777');
      await tapKey(t, 'ship.submit');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0001/ship').single.data, {
        'carrier': 'DHL',
        'tracking': 'DHL777',
        'weight_g': 850,
        'cost': '12.5',
        'duties_paid_by': '',
        'with': ['mko_order0002'],
      });
      expect(find.text('DHL123456'), findsOneWidget, reason: 'the shipments queue opens');
    });

    testWidgets('prices, then a label after the question, then the PDF', (t) async {
      final app = await open(t, Warehouse());
      await tapKey(t, 'ship.rates');
      expect(find.text('Price only'), findsOneWidget, reason: 'EasyPost labels are switched off');
      expect(find.text('Aramex: not available'), findsOneWidget);
      await tapKey(t, 'rate.0.buy');
      expect(find.text('Book DHL Express for 21.4 USD? The courier will charge your account.'), findsOneWidget);
      await tapKey(t, 'confirm.no');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0001/label'), isEmpty);
      await tapKey(t, 'rate.0.buy');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0001/label').single.data, {
        'carrier': 'dhl',
        'code': 'P',
        'price': 21.4,
        'duties_paid_by': '',
        'with': ['mko_order0002'],
        'weight_g': 850,
      });
      await tapKey(t, 'ship.print');
      expect(app.shared, ['label-DHL999.pdf']);
    });

    testWidgets('no answer to a label purchase is never retried, and a second purchase is blocked', (t) async {
      final wh = Warehouse()..label = (o) => throw DioException(requestOptions: o, type: DioExceptionType.receiveTimeout);
      final app = await open(t, wh);
      await tapKey(t, 'ship.rates');
      await tapKey(t, 'rate.0.buy');
      await tapKey(t, 'confirm.yes');
      expect(app.adapter.to('/api/warehouse/orders/mko_order0001/label'), hasLength(1));
      expect(find.textContaining('may already be booked'), findsOneWidget);
      await t.tap(find.byKey(const Key('rate.0.buy')));
      await t.pumpAndSettle();
      expect(find.byKey(const Key('confirm.yes')), findsNothing);
    });
  });

  group('inspection photos', () {
    testWidgets('camera and gallery, up to 8, sent as JPEG data URLs', (t) async {
      final app = WarehouseTestApp(Warehouse().call);
      await app.pump(t);
      await tapKey(t, 'queue.tab.orders');
      await tapKey(t, 'order.mko_order0002.photos');
      expect(find.text('• Red shoes Size 42 × 1'), findsOneWidget);
      await tapKey(t, 'inspection.camera');
      app.photos.gallery = 8;
      await tapKey(t, 'inspection.gallery');
      expect(find.text('Up to 8 photos per order'), findsOneWidget);
      app.photos.gallery = 1;
      await tapKey(t, 'inspection.gallery');
      await tapKey(t, 'inspection.send');
      final images = (app.adapter.to('/api/warehouse/orders/mko_order0002/qc-photos').single.data! as Map)['images'] as List;
      expect(images, hasLength(2));
      expect(images.first, startsWith('data:image/jpeg;base64,'));
    });

    testWidgets('a photo taken before Android closed the app comes back to its own order', (t) async {
      final app = WarehouseTestApp(Warehouse().call)..photos.waitingFor = 'mko_order0002';
      await app.pump(t);
      await tapKey(t, 'queue.tab.orders');
      await tapKey(t, 'order.mko_order0002.photos');
      expect(find.byKey(const ValueKey('inspection.photo.0')), findsOneWidget);
    });
  });

  for (final (name, size) in [('small phone', const Size(320, 640)), ('tablet', const Size(1280, 900))]) {
    for (final language in ['en', 'ar']) {
      testWidgets('no overflow: $name, $language, dark, large text', (t) async {
        t.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        final app = WarehouseTestApp(Warehouse().call, language: language, theme: 'dark');
        await app.pump(t, size: size);
        expect(find.descendant(of: find.byType(KBand), matching: find.byType(KObject)), findsOneWidget);
        for (final q in ['orders', 'stock', 'storage', 'services', 'shipments']) {
          await tapKey(t, 'queue.tab.$q');
          final page = find.byType(CustomScrollView);
          for (var i = 0; i < 6; i++) {
            await t.drag(page, const Offset(0, -500));
            await t.pumpAndSettle();
          }
          t.widget<CustomScrollView>(page).controller?.jumpTo(0);
          await t.drag(page, const Offset(0, 6000));
          await t.pumpAndSettle();
        }
        expect(t.takeException(), isNull);
      });
    }
  }

  testWidgets('an expired session returns to sign-in', (t) async {
    final wh = Warehouse();
    var expired = false;
    final app = WarehouseTestApp((o, n) => expired ? json(401, {'error': 'Please sign in'}) : wh.call(o, n));
    await app.pump(t);
    expired = true;
    await tapKey(t, 'overview.refresh');
    expect(find.byKey(const Key('signin.submit')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });
}
