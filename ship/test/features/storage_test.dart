// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart' show KButton;
import 'package:kinan_ship/features/bookings/domain/booking.dart';
import 'package:kinan_ship/features/bookings/presentation/booking_status_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

/// 1 × 1 PNG.
final _png = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

Map<String, Object?> _parcel(String id, {bool ship = true, String? waiting}) => {
  'id': id,
  'tracking': 'TRK-$id',
  'warehouse': 'Guangzhou',
  'country': 'CN',
  'city': 'Guangzhou',
  'weight_g': 1500,
  'can_ship': ship,
  'waiting': waiting,
};

Map<String, Object?> _job({String status = 'review', String? payUrl, bool canCancel = false}) => {
  'id': 'pjb_1',
  'ref': 'KC0A1B2C3D',
  'service_label': 'Photo inspection',
  'status': status,
  'status_label': status == 'review' ? 'Photos are ready: check them' : 'Waiting for payment',
  'parcels': ['TRK-p1'],
  'price_minor': 250,
  'pay_url': payUrl,
  'photos': status == 'review' ? 1 : 0,
  'revision': 3,
  'can_cancel': canCancel,
};

void main() {
  late List<Map<String, Object?>> parcels;
  late List<Map<String, Object?>> jobs;
  late List<Map<String, Object?>> plans;
  ResponseBody? Function(RequestOptions o)? first;

  setUp(() {
    parcels = [_parcel('p1'), _parcel('p2'), _parcel('p3', ship: false, waiting: 'booked')];
    jobs = [];
    plans = [];
    first = null;
  });

  Future<ShipTestApp> start(WidgetTester t, {String language = 'en', bool signedIn = true}) async {
    final app = ShipTestApp(
      (o, n) => backend(
        extra: (o) {
          final hit = first?.call(o);
          if (hit != null) return hit;
          return switch ((o.method, o.uri.path)) {
            ('GET', '/api/ship/parcels') => json(200, {'parcels': parcels}),
            ('GET', '/api/ship/services') => json(200, {
              'jobs': jobs,
              'prices': {'inspection': 250, 'combine': 100},
              'repacked': true,
            }),
            ('POST', '/api/ship/services') => json(200, _job(status: 'pending_payment', payUrl: 'https://checkout.stripe.com/c/pay/1')),
            ('POST', '/api/ship/services/pjb_1/decision') || ('POST', '/api/ship/services/pjb_1/cancel') => json(200, _job()),
            ('GET', '/api/ship/services/pjb_1/photos/0') => ResponseBody.fromBytes(
              _png,
              200,
              headers: {
                Headers.contentTypeHeader: ['image/png'],
              },
            ),
            ('GET', '/api/ship/collect') => json(200, {
              'free_days': 60,
              'wait_days': 21,
              'max_parcels': 20,
              'warehouses': [
                {'key': 'gz', 'name': 'Guangzhou', 'country': 'CN'},
              ],
              'plans': plans,
            }),
            ('POST', '/api/ship/collect') || ('POST', '/api/ship/collect/cpl_1/stop') => json(200, {}),
            ('POST', '/api/ship/collect/cpl_1/confirm') => json(200, {'pay_url': 'https://checkout.stripe.com/c/pay/2'}),
            ('GET', '/api/ship/warehouses') => json(200, {
              'warehouses': [
                {
                  'name': 'Kinan Malta',
                  'country': 'MT',
                  'city': 'Valletta',
                  'postal_code': 'VLT 1000',
                  'recipient': 'Kinan KN-77',
                  'phone': '+35600000000',
                  'line1': '1 Test Street',
                },
              ],
            }),
            _ => null,
          };
        },
      )(o, n),
      session: signedIn ? const AuthTokens(accessToken: 'tok-1') : null,
      language: language,
    );
    addTearDown(app.dispose);
    await app.pump(t);
    await t.binding.setSurfaceSize(const Size(400, 3600));
    await t.pumpAndSettle();
    return app;
  }

  Future<void> tap(WidgetTester t, String key) async {
    await t.ensureVisible(find.byKey(Key(key)));
    await t.pumpAndSettle();
    await t.tap(find.byKey(Key(key)));
    await t.pumpAndSettle();
  }

  Iterable<Object?> posted(ShipTestApp app, String path) => app.adapter.to(path).where((c) => c.method == 'POST').map((c) => c.data);
  bool enabled(WidgetTester t, String key) => t.widget<KButton>(find.byKey(Key(key))).onPressed != null;

  testWidgets('a guest has no storage', (t) async {
    final app = await start(t, signedIn: false);
    expect(find.byKey(const Key('home.storage')), findsNothing);
    expect(app.adapter.to('/api/ship/parcels'), isEmpty);
  });

  testWidgets('services: the chosen parcels and the price that was read go out, then the payment page opens', (t) async {
    final app = await start(t);
    await tap(t, 'home.storage');
    expect(find.text('Booked with Kinan Ship'), findsOneWidget);
    expect(t.widget<Checkbox>(find.byKey(const Key('storage.pick.p3'))).onChanged, isNull);
    expect(enabled(t, 'storage.ask.inspection'), isFalse);
    await tap(t, 'storage.pick.p1');
    expect(enabled(t, 'storage.ask.inspection'), isTrue);
    expect(enabled(t, 'storage.ask.combine'), isFalse);
    await tap(t, 'storage.pick.p2');
    expect(enabled(t, 'storage.ask.inspection'), isFalse);
    await t.enterText(find.byKey(const Key('storage.note')), ' fragile ');
    await tap(t, 'storage.ask.combine');
    expect(posted(app, '/api/ship/services'), [
      {
        'service': 'combine',
        'parcel_ids': ['p1', 'p2'],
        'price_minor': 200,
        'note': 'fragile',
      },
    ]);
    expect(app.external, [Uri.parse('https://checkout.stripe.com/c/pay/1')]);
  });

  testWidgets('a refused service shows why and keeps the choice', (t) async {
    first = (o) =>
        o.method == 'POST' && o.uri.path == '/api/ship/services' ? json(409, {'error': 'The price has changed. Refresh the page'}) : null;
    final app = await start(t);
    await tap(t, 'home.storage');
    await tap(t, 'storage.pick.p1');
    await tap(t, 'storage.ask.inspection');
    expect(find.text('The price has changed. Refresh the page'), findsOneWidget);
    expect(t.widget<Checkbox>(find.byKey(const Key('storage.pick.p1'))).value, isTrue);
    expect(app.external, isEmpty);
  });

  testWidgets('inspection photos: read with the session, answered with the revision that was seen', (t) async {
    jobs = [_job()];
    final app = await start(t);
    await tap(t, 'home.storage');
    final photo = app.adapter.to('/api/ship/services/pjb_1/photos/0').single;
    expect(photo.headers['Authorization'], 'Bearer tok-1');
    expect(photo.query, {'r': '3'});
    await tap(t, 'storage.wrong.pjb_1');
    expect(enabled(t, 'storage.problem.pjb_1'), isFalse); // a reason first
    await t.enterText(find.byKey(const Key('storage.why.pjb_1')), 'Wrong colour');
    await t.pumpAndSettle();
    await tap(t, 'storage.problem.pjb_1');
    expect(posted(app, '/api/ship/services/pjb_1/decision'), [
      {'ok': false, 'revision': 3, 'note': 'Wrong colour'},
    ]);
  });

  testWidgets('cancelling a service asks first', (t) async {
    jobs = [_job(status: 'pending_payment', payUrl: 'https://checkout.stripe.com/c/pay/1', canCancel: true)];
    final app = await start(t);
    await tap(t, 'home.storage');
    await tap(t, 'storage.cancel.pjb_1');
    await t.tap(find.text('Keep it'));
    await t.pumpAndSettle();
    expect(posted(app, '/api/ship/services/pjb_1/cancel'), isEmpty);
    await tap(t, 'storage.cancel.pjb_1');
    await tap(t, 'storage.confirm');
    expect(posted(app, '/api/ship/services/pjb_1/cancel'), hasLength(1));
  });

  testWidgets('a stored parcel is sent by the warehouse: no origin, no parcel sizes, no sender', (t) async {
    final app = await start(t);
    await tap(t, 'home.storage');
    await tap(t, 'storage.send.p1');
    expect(find.byKey(const Key('ship.stored')), findsOneWidget);
    expect(find.byKey(const Key('ship.from.city')), findsNothing);
    expect(find.byKey(const Key('ship.parcels.0.weight_kg')), findsNothing);
    await t.enterText(find.byKey(const Key('ship.to.city')), 'Valletta');
    await t.enterText(find.byKey(const Key('ship.goods.description')), 'Books');
    await tap(t, 'ship.compare');
    final sent = posted(app, '/api/ship/quotes').single! as Map;
    expect(sent['stored_parcel'], 'p1');
    expect(sent.keys, isNot(anyOf(contains('from'), contains('parcels'))));
    expect(find.text('Our warehouse hands the parcel to the carrier'), findsNWidgets(2));
    await tap(t, 'offer.slow.choose');
    await tap(t, 'offer.slow.book');
    expect(find.byKey(const Key('book.fromStorage')), findsOneWidget);
    expect(find.byKey(const Key('book.sender.name')), findsNothing);
    await tap(t, 'book.submit');
    expect((posted(app, '/api/ship/bookings').single! as Map).containsKey('sender'), isFalse);
  });

  testWidgets('a chosen warehouse fills the place and the address; an edited place loses it', (t) async {
    final app = await start(t);
    Future<void> choose() async {
      await t.tap(find.byWidgetPredicate((w) => '${w.key}'.contains('ship.to.warehouse')));
      await t.pumpAndSettle();
      await t.tap(find.text('Kinan Malta').last);
      await t.pumpAndSettle();
    }

    await choose();
    await t.enterText(find.byKey(const Key('ship.from.city')), 'London');
    await tap(t, 'ship.compare');
    expect((posted(app, '/api/ship/quotes').single! as Map)['to'], {'country': 'MT', 'city': 'Valletta', 'postal_code': 'VLT 1000'});
    await tap(t, 'offer.slow.choose');
    await tap(t, 'offer.slow.book');
    expect(find.text('Kinan KN-77'), findsOneWidget);
    expect(find.text('1 Test Street'), findsOneWidget);
    await t.pageBack();
    await t.pumpAndSettle();
    await t.enterText(find.byKey(const Key('ship.to.city')), 'Sliema');
    await tap(t, 'ship.compare');
    await tap(t, 'offer.slow.choose');
    await tap(t, 'offer.slow.book');
    expect(find.text('Kinan KN-77'), findsNothing);
  });

  testWidgets('collecting: start, pack for the price shown, stop only after a yes', (t) async {
    final app = await start(t);
    await tap(t, 'home.storage');
    expect(enabled(t, 'collect.start'), isFalse);
    await tap(t, 'collect.country');
    await t.tap(find.text('Malta').last);
    await t.pumpAndSettle();
    await t.enterText(find.byKey(const Key('collect.expected')), '3');
    plans = [
      {
        'id': 'cpl_1',
        'status': 'ready',
        'status_label': 'Ready to combine',
        'warehouse': 'Guangzhou',
        'to_country': 'MT',
        'reason': 'complete',
        'arrived': 3,
        'combine_minor': 300,
        'advice': {'carrier': 'YunExpress', 'service': 'Air', 'together_minor': 2000, 'saving_minor': 700, 'departs_on': '2027-01-04'},
      },
    ];
    await tap(t, 'collect.start');
    expect(posted(app, '/api/ship/collect'), [
      {'warehouse_key': 'gz', 'to_country': 'MT', 'expected': '3', 'wait_days': '21'},
    ]);
    expect(find.byKey(const Key('collect.start')), findsNothing); // its only warehouse is in use
    expect(find.textContaining('€7.00'), findsOneWidget);
    await tap(t, 'collect.pack.cpl_1');
    expect(posted(app, '/api/ship/collect/cpl_1/confirm'), [
      {'price_minor': 300},
    ]);
    expect(app.external, [Uri.parse('https://checkout.stripe.com/c/pay/2')]);
    await tap(t, 'collect.stop.cpl_1');
    expect(posted(app, '/api/ship/collect/cpl_1/stop'), isEmpty);
    await tap(t, 'storage.confirm');
    expect(posted(app, '/api/ship/collect/cpl_1/stop'), hasLength(1));
  });

  testWidgets('a booking is cancelled after a yes; a paid one says the team refunds it', (t) async {
    var asked = false;
    first = (o) => switch (o.uri.path) {
      '/api/ship/bookings/KS-1001/cancel' => () {
        asked = true;
        return json(200, {...booking(status: 'paid'), 'cancel_requested': true});
      }(),
      '/api/ship/bookings/KS-1001' => json(200, {...booking(status: 'paid'), 'cancel_requested': asked}),
      _ => null,
    };
    final app = await start(t);
    t
        .state<NavigatorState>(find.byType(Navigator).first)
        .push(MaterialPageRoute<void>(builder: (_) => const BookingStatusScreen(saved: SavedBooking('KS-1001', 'secret-t'))));
    await t.pumpAndSettle();
    await tap(t, 'status.cancel');
    expect(posted(app, '/api/ship/bookings/KS-1001/cancel'), isEmpty);
    await tap(t, 'status.cancel.yes');
    expect(posted(app, '/api/ship/bookings/KS-1001/cancel'), [
      {'t': 'secret-t'},
    ]);
    expect(find.byKey(const Key('status.cancel')), findsNothing);
    expect(find.text('You asked to cancel. Our team cancels the booking and refunds you.'), findsOneWidget);
  });

  for (final language in ['ar', 'de']) {
    testWidgets('a small phone with large text shows it all without overflow ($language)', (t) async {
      jobs = [_job(), _job(status: 'pending_payment', payUrl: 'https://checkout.stripe.com/c/pay/1', canCancel: true)..['id'] = 'pjb_2'];
      plans = [
        {
          'id': 'cpl_1',
          'status': 'ready',
          'status_label': 'Ready to combine',
          'warehouse': 'Guangzhou',
          'to_country': 'MT',
          'reason': 'storage',
          'arrived': 2,
          'coming': 1,
          'weight_g': 3000,
          'combine_minor': 0,
        },
      ];
      await start(t, language: language);
      await tap(t, 'home.storage');
      t.platformDispatcher.textScaleFactorTestValue = 1.6;
      addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
      await t.binding.setSurfaceSize(const Size(320, 640));
      await t.pumpAndSettle();
      expect(t.takeException(), isNull);
      expect(find.byKey(const Key('collect.pack.cpl_1')), findsOneWidget);
    });
  }
}
