// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_core/core/ui/k_step_indicator.dart';
import 'package:kinan_shop/features/cart_checkout/domain/delivery_estimate.dart' show DayUnit;
import 'package:kinan_shop/features/orders_tracking/orders_module.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The website's orders list (`ordersList()` in public/shop.html).
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'Ali', role: 'buyer');

  var status = 'paid';
  var shipments = <Object>[];
  Object? window;
  double? weighed;
  var address = <String, Object?>{
    'name': 'Ali K',
    'line1': '1 High St',
    'city': 'London',
    'postal_code': 'N1 1AA',
    'country': 'GB',
    'phone': '+447700900000',
  };
  final order = <String, Object?>{
    'id': 'ord_abcdef123456',
    'currency': 'usd',
    'subtotal': 31.98,
    'shipping_fee': 6,
    'discount': 2,
    'coupon_code': 'HELLO',
    'total': 35.98,
    'created_at': DateTime.utc(2026, 12, 1, 10).millisecondsSinceEpoch,
    'lines': [
      {
        'line_no': 1,
        'title': 'Linen cushion cover',
        'props': 'Sand / 45 cm',
        'qty': 2,
        'price': 15.99,
        'image': null,
        'listing_id': 'lst_qa1',
      },
    ],
  };

  Future<TestApp> open(WidgetTester tester, List<Object> orders, {String language = 'en'}) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/buyer/reviews' => json(200, []),
        'GET /api/buyer/orders/ord_abcdef123456/messages' => json(200, {
          'messages': [
            {'text': 'Hello buyer'},
          ],
        }),
        'GET /api/buyer/orders' => json(200, orders),
        'GET /api/buyer/orders/ord_abcdef123456' => json(200, {
          ...order,
          'status': status,
          'shipping_address': address,
          'shipping_settled': weighed == null ? null : {'result': 'ok', 'diff': 0, 'actual_weight_kg': weighed},
        }),
        'GET /api/v1/orders/ord_abcdef123456/tracking' => json(200, {
          'order_id': 'ord_abcdef123456',
          'status': status,
          'delivery_window': window,
          'shipments': shipments,
        }),
        'POST /api/buyer/orders/ord_abcdef123456/cancel' => () {
          status = 'cancelled';
          return json(200, {...order, 'status': status});
        }(),
        _ => json(200, {'items': <Object>[]}),
      },
      session: const AuthTokens(accessToken: 'tok'),
      language: language,
    );
    addTearDown(app.dispose);
    await tester.binding.setSurfaceSize(const Size(400, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await app.container.read(sessionProvider.notifier).signedIn(me);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    app.container.read(shellTabProvider.notifier).show(ShellTab.orders);
    await tester.pumpAndSettle();
    return app;
  }

  testWidgets('rows show the short reference, item count, "+N" lines and the status pill', (tester) async {
    await open(tester, [
      {
        'id': 'ord_abcdef123456',
        'status': 'shipped',
        'currency': 'usd',
        'total': 35.98,
        'created_at': DateTime.utc(2026, 12, 1).millisecondsSinceEpoch,
        'lines': [
          {'title': 'Linen cushion cover', 'qty': 2, 'image': null},
          {'title': 'Tea towel', 'qty': 1, 'image': null},
        ],
      },
    ]);
    expect(find.text('Your orders'), findsOneWidget);
    expect(find.byKey(const Key('orders.ord_abcdef123456')), findsOneWidget);
    expect(find.textContaining('#EF123456'), findsOneWidget);
    expect(find.textContaining('3 items'), findsOneWidget);
    expect(find.textContaining('+1', findRichText: true), findsOneWidget);
    expect(find.text('On its way'), findsOneWidget);
  });

  testWidgets('no orders: the website empty state with "Start shopping"', (tester) async {
    await open(tester, []);
    expect(find.byKey(const Key('orders.empty')), findsOneWidget);
    expect(find.text('No orders yet'), findsOneWidget);
    await tester.tap(find.text('Start shopping'));
    await tester.pumpAndSettle();
  });

  testWidgets('order page: lines, totals with coupon, address; cancel asks first and is sent once', (tester) async {
    status = 'paid';
    final app = await open(tester, [
      {...order, 'status': 'paid'},
    ]);
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();
    expect(find.text('Order tracking'), findsOneWidget);
    expect(find.text('Order \u2066#EF123456\u2069 • KINAN Shop'), findsOneWidget);
    expect(find.text('Linen cushion cover'), findsWidgets);
    expect(find.textContaining('Sand / 45 cm'), findsOneWidget);
    expect(find.text('\$31.98'), findsNWidgets(2), reason: 'line total 2 × 15.99, and the subtotal');
    expect(find.text('Discount HELLO'), findsOneWidget);
    expect(tester.widget<Text>(find.byKey(const Key('order.total'))).data, '\$35.98');
    expect(find.textContaining('1 High St'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('order.cancel')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.cancel')));
    await tester.pumpAndSettle();
    expect(find.text('Cancel this order? If you already paid, you will be refunded.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('order.cancel.confirm')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/buyer/orders/ord_abcdef123456/cancel'), hasLength(1));
    expect(find.byKey(const Key('order.cancel')), findsNothing, reason: 'a cancelled order cannot be cancelled again');
    expect(app.container.read(orderDetailProvider('ord_abcdef123456')).value?.status, 'cancelled');
  });

  testWidgets('journey, delivery, warehouse, inspection, invoice, reviews and support', (tester) async {
    status = 'delivered';
    final original = Map<String, Object?>.of(order);
    addTearDown(() {
      order
        ..clear()
        ..addAll(original);
    });
    order.addAll({
      'hold': true,
      'direct': [
        {
          'items': ['Scarf'],
          'label': 'Sent',
          'tracking': [
            {'number': 'AB12', 'url': 'https://example.test/'},
          ],
        },
      ],
      'qc': {'requested': true, 'photos': 0},
    });
    final app = await open(tester, [
      {...order, 'status': status},
    ]);
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();
    for (final label in [
      'Order confirmed',
      'Separate parcel',
      'Track parcel',
      'Stored in our warehouse',
      'Photo inspection requested',
      'Invoice (PDF)',
      'Write a review',
      'Messages',
    ]) {
      expect(find.textContaining(label), findsWidgets);
    }
    Future<void> tap(String label) async {
      final f = find.text(label);
      await tester.ensureVisible(f);
      await tester.pumpAndSettle();
      await tester.tap(f);
      await tester.pumpAndSettle();
    }

    await tap('Report a delivery problem');
    await tester.enterText(find.byType(TextField).last, 'Late');
    await tester.pumpAndSettle();
    await tap('Send');
    expect(app.adapter.to('/api/buyer/orders/ord_abcdef123456/messages').where((c) => c.method == 'POST').single.data, {
      'thread': 'kinan',
      'text': 'Parcel is late\nLate',
    });
    await tap('Messages');
    expect(find.textContaining('Hello buyer'), findsOneWidget);
  });

  testWidgets('only finished orders can be selected and hidden', (tester) async {
    final app = await open(tester, [
      {...order, 'status': 'shipped', 'hold': true},
      {...order, 'id': 'done', 'status': 'refunded', 'hold': false},
    ]);
    expect(find.text('Stored'), findsOneWidget);
    for (final label in ['Select', 'Select all', 'Delete (1)', 'Delete']) {
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
      if (label == 'Select') expect(find.byType(Checkbox), findsOneWidget);
    }
    expect(app.adapter.to('/api/buyer/orders/hide').single.data, {
      'ids': ['done'],
    });
    expect(app.adapter.to('/api/buyer/orders').length, greaterThan(1));
  });

  testWidgets('shipped order: route header to the delivery city, parcel timeline (folded), copy tracking number', (tester) async {
    status = 'shipped';
    shipments = [
      {
        'source': 'direct',
        'carrier': null,
        'carrier_name': 'Royal Mail',
        'tracking_number': 'RM123456789GB',
        'url': null,
        'events': [
          for (var i = 6; i >= 1; i--) {'text': 'Update $i', 'place': 'Hub $i', 'at': '2026-12-1${i}T10:00:00Z'},
        ],
      },
    ];
    addTearDown(() {
      status = 'paid';
      shipments = [];
    });
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String?;
      return null;
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
    await open(tester, [
      {...order, 'status': 'shipped'},
    ]);
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('order.route')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('order.route')), matching: find.text('London')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('order.route')), matching: find.text('KINAN warehouse')), findsOneWidget);
    expect(find.byKey(const Key('order.steps')), findsOneWidget);

    expect(
      find.descendant(of: find.byKey(const Key('order.updates.RM123456789GB')), matching: find.text('Royal Mail • RM123456789GB')),
      findsOneWidget,
    );
    expect(find.text('Update 6'), findsOneWidget, reason: 'newest first');
    expect(find.text('Update 3'), findsOneWidget);
    expect(find.text('Update 2'), findsNothing, reason: 'folded to four updates');
    await tester.ensureVisible(find.text('Show all updates', skipOffstage: false));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Show all updates'));
    await tester.pumpAndSettle();
    expect(find.text('Update 1', skipOffstage: false), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('order.copyTracking')));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView).first, const Offset(0, 300));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.copyTracking')));
    await tester.pumpAndSettle();
    expect(find.text('Tracking number copied'), findsOneWidget);
    expect(copied, 'RM123456789GB');
  });

  test('the route header is hidden before payment and after an order ends', () {
    for (final s in ['pending_payment', 'cancelled', 'refunded', 'unknown']) {
      expect(routeProgress(s), isNull, reason: s);
    }
    expect(routeProgress('delivered'), 1);
    final order = ['paid', 'procuring', 'awaiting_parcels', 'ready_to_ship', 'shipped', 'delivered'].map(routeProgress).toList();
    for (var i = 1; i < order.length; i++) {
      expect(order[i]!, greaterThan(order[i - 1]!));
    }
  });

  testWidgets('warehouse parcel: world map to the delivery country, stage pill, estimated dates, five-step bar, '
      'details and support buttons', (tester) async {
    status = 'shipped';
    window = {'min_days': 5, 'max_days': 8, 'unit': 'business_days'};
    address = {...address, 'country': 'United Kingdom', 'country_code': 'GB'};
    weighed = 2.4;
    shipments = [
      {
        'source': 'warehouse',
        'carrier': 'SFC',
        'carrier_name': 'SFC',
        'tracking_number': 'SF0000000001',
        'url': null,
        'stage': 7,
        'events': [
          {'text': 'Import customs clearance started', 'place': 'London', 'at': '2026-12-09T10:00:00Z'},
          {'text': 'Departed from the origin country', 'place': 'Guangzhou', 'at': '2026-12-05T10:00:00Z'},
        ],
      },
    ];
    addTearDown(() {
      status = 'paid';
      shipments = [];
      window = null;
      weighed = null;
      address = {...address, 'country': 'GB'}..remove('country_code');
    });
    await open(tester, [
      {...order, 'status': 'shipped'},
    ]);
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();

    final map = find.byKey(const Key('order.map'));
    expect(map, findsOneWidget);
    for (final label in ['KINAN warehouse, China 🇨🇳', 'London, United Kingdom 🇬🇧', 'In customs clearance', 'Live tracking • SFC']) {
      expect(
        find.descendant(of: map, matching: find.text(label)),
        findsOneWidget,
        reason: label,
      );
    }
    expect(
      find.descendant(of: map, matching: find.byIcon(Icons.local_shipping_rounded)),
      findsOneWidget,
      reason: 'SFC: mode unknown, no plane',
    );
    // Ordered Tue 1 Dec 2026: 5–8 business days → by Friday 11 December.
    expect(find.text('Friday, December 11, 2026'), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('order.eta')), matching: find.text('SFC • Parcel weighs 2.4 kg')), findsOneWidget);
    final steps = tester.widget<KStepIndicator>(find.byType(KStepIndicator));
    expect(steps.steps, ['Ordered', 'At the warehouse', 'On its way', 'Customs', 'Delivery']);
    expect(steps.currentIndex, 3);
    expect(find.text('Shipment updates'), findsOneWidget);
    expect(find.byKey(const Key('order.live')), findsOneWidget);
    expect(find.text('SFC • SF0000000001'), findsOneWidget);
    expect(find.text('Import customs clearance started'), findsOneWidget);
    expect(find.textContaining('Dec 9 • '), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('order.support'), skipOffstage: false));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView).first, const Offset(0, 250));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.support')));
    await tester.pumpAndSettle();
    expect(find.text('Messages'), findsWidgets, reason: 'scrolled to the delivery-problem / messages section');
  });

  testWidgets('a parcel the seller ships directly keeps the drawn route (its origin is unknown)', (tester) async {
    status = 'shipped';
    address = {...address, 'country_code': 'GB'};
    shipments = [
      {'source': 'direct', 'carrier_name': 'Royal Mail', 'tracking_number': 'RM1', 'events': []},
    ];
    addTearDown(() {
      status = 'paid';
      shipments = [];
      address = {...address}..remove('country_code');
    });
    await open(tester, [
      {...order, 'status': 'shipped'},
    ]);
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('order.route')), findsOneWidget);
    expect(find.byKey(const Key('order.map')), findsNothing);
    expect(find.text('Updates appear here as soon as the carrier scans the parcel.'), findsOneWidget);
  });

  testWidgets('express air parcel in flight, in Arabic: plane on the map, "in air transit", Western digits', (tester) async {
    status = 'shipped';
    window = {'min_days': 5, 'max_days': 8, 'unit': 'business_days'};
    address = {...address, 'city': 'فاليتا', 'country': 'Malta', 'country_code': 'MT'};
    shipments = [
      {
        'source': 'warehouse',
        'carrier_name': 'DHL Express',
        'tracking_number': '1234567890',
        'stage': 5,
        'events': [
          {'text': 'Departed from the origin country', 'place': 'Hong Kong', 'at': '2026-12-19T08:30:00Z'},
        ],
      },
    ];
    addTearDown(() {
      status = 'paid';
      shipments = [];
      window = null;
      address = {...address, 'city': 'London', 'country': 'GB'}..remove('country_code');
    });
    await open(tester, [
      {...order, 'status': 'shipped'},
    ], language: 'ar');
    await tester.tap(find.byKey(const Key('orders.ord_abcdef123456')));
    await tester.pumpAndSettle();
    final map = find.byKey(const Key('order.map'));
    expect(find.descendant(of: map, matching: find.byIcon(Icons.flight_rounded)), findsOneWidget);
    for (final label in ['فاليتا، مالطا 🇲🇹', 'مستودع كنان، الصين 🇨🇳', 'قيد العبور الجوي', 'تتبع مباشر • شحن جوي سريع']) {
      expect(
        find.descendant(of: map, matching: find.text(label)),
        findsOneWidget,
        reason: label,
      );
    }
    expect(find.text('في الرحلة الجوية'), findsOneWidget);
    expect(find.textContaining('11 ديسمبر 2026'), findsOneWidget, reason: 'Western digits');
    expect(find.text('شحن سريع (طيران) • 1234567890'), findsOneWidget, reason: 'not weighed yet: the tracking number instead');
    final steps = tester.widget<KStepIndicator>(find.byType(KStepIndicator));
    expect(steps.steps, ['تم الطلب', 'في المستودع', 'قيد الطيران', 'الجمارك', 'التسليم']);
    expect(steps.currentIndex, 2);
  });

  test('shipping mode from the carrier: express couriers and postal EMS fly, others claim nothing', () {
    for (final c in ['DHL Express', 'Aramex', 'FedEx', 'UPS', 'SMSA']) {
      expect(shipModeOf(c), ShipMode.expressAir, reason: c);
    }
    for (final c in ['EMS / China Post', 'EUB', 'ePacket']) {
      expect(shipModeOf(c), ShipMode.airMail, reason: c);
    }
    for (final c in ['SFC', '4PX', 'YunExpress', 'Cainiao', 'Royal Mail', null, '']) {
      expect(shipModeOf(c), ShipMode.other, reason: '$c');
    }
  });

  test('Western digits and country flags', () {
    expect(latinDigits('الخميس، ٢٤ ديسمبر ٢٠٢٦'), 'الخميس، 24 ديسمبر 2026');
    expect(latinDigits('۱۲:۳۰'), '12:30');
    expect(latinDigits('Dec 24'), 'Dec 24');
    expect(flagOf('mt'), '🇲🇹');
    expect(flagOf('GB'), '🇬🇧');
    expect(flagOf('United Kingdom'), '');
    expect(flagOf(null), '');
  });

  test('five-step bar: confirmed → warehouse → on its way → customs → delivered', () {
    expect(orderStepIndex('paid'), 0);
    for (final s in ['procuring', 'awaiting_parcels', 'ready_to_ship']) {
      expect(orderStepIndex(s), 1, reason: s);
    }
    expect(orderStepIndex('shipped'), 2);
    expect(orderStepIndex('shipped', stage: 5), 2);
    for (final st in [6, 7, 8, 9]) {
      expect(orderStepIndex('shipped', stage: st), 3, reason: '$st');
    }
    expect(orderStepIndex('shipped', stage: 10), 4);
    expect(orderStepIndex('shipped', stage: 12), 5, reason: 'carrier says delivered: every step complete');
    expect(orderStepIndex('delivered'), 5);
  });

  test('route progress follows the carrier milestones once shipped', () {
    final shipped = [null, 5, 7, 10, 12].map((st) => routeProgress('shipped', stage: st)!).toList();
    for (var i = 1; i < shipped.length; i++) {
      expect(shipped[i], greaterThan(shipped[i - 1]));
    }
    expect(routeProgress('shipped', stage: 12), 1);
  });

  test('delivery dates skip weekends for business days', () {
    final tue = DateTime(2026, 12, 1);
    expect(addDeliveryDays(tue, 5, DayUnit.businessDays), DateTime(2026, 12, 8));
    expect(addDeliveryDays(tue, 8, DayUnit.businessDays), DateTime(2026, 12, 11));
    expect(addDeliveryDays(tue, 5, DayUnit.calendarDays), DateTime(2026, 12, 6));
  });
}
