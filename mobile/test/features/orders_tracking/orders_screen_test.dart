// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/orders_tracking/orders_module.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The website's orders list (`ordersList()` in public/shop.html).
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'Ali', role: 'buyer');

  var status = 'paid';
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
    'shipping_address': {
      'name': 'Ali K',
      'line1': '1 High St',
      'city': 'London',
      'postal_code': 'N1 1AA',
      'country': 'GB',
      'phone': '+447700900000',
    },
  };

  Future<TestApp> open(WidgetTester tester, List<Object> orders) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/buyer/reviews' => json(200, []),
        'GET /api/buyer/orders/ord_abcdef123456/messages' => json(200, {
          'messages': [
            {'text': 'Hello buyer'},
          ],
        }),
        'GET /api/buyer/orders' => json(200, orders),
        'GET /api/buyer/orders/ord_abcdef123456' => json(200, {...order, 'status': status}),
        'GET /api/v1/orders/ord_abcdef123456/tracking' => json(200, {
          'order_id': 'ord_abcdef123456',
          'status': status,
          'shipments': <Object>[],
        }),
        'POST /api/buyer/orders/ord_abcdef123456/cancel' => () {
          status = 'cancelled';
          return json(200, {...order, 'status': status});
        }(),
        _ => json(200, {'items': <Object>[]}),
      },
      session: const AuthTokens(accessToken: 'tok'),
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
    expect(find.text('Order EF123456'), findsOneWidget);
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
    // No stages on phones (owner, 25 Dec 2026): the status name and the parcel card tell where the order is.
    expect(find.byKey(const Key('tracking.timeline')), findsNothing);
    expect(find.text('Preparing'), findsNothing);
    for (final label in [
      'Delivered',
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

    await tap('Ship my stored orders now');
    expect(app.adapter.to('/api/buyer/ship-stored').single.method, 'POST');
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
}
