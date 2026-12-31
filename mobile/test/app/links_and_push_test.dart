// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/push/push_providers.dart';
import 'package:kinan_shop/composition.dart';
import 'package:kinan_shop/core/push/push_messaging.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/features/catalog/presentation/product_screen.dart';
import 'package:kinan_shop/features/orders_tracking/orders_module.dart';
import 'package:kinan_shop/routing/app_routes.dart';

import '../support/fake_http.dart';
import '../support/test_app.dart';

/// The real app shell, router, push service and session wiring; only Firebase, the OS link source and HTTP are fakes.
void main() {
  const user = {'id': 'u1', 'email': 'a@example.test', 'name': 'A', 'role': 'buyer'};
  late FakeMessaging messaging;
  late FakeLinks links;

  Future<TestApp> start(WidgetTester tester) async {
    messaging = FakeMessaging();
    links = FakeLinks();
    final app = TestApp(
      (o, _) {
        final route = '${o.method} ${o.uri.path}';
        if (route == 'POST /api/auth/login') return json(200, {'token': 'tok_u1', 'user': user});
        if (route == 'GET /api/buyer/cart') return json(200, {'items': <Object>[]});
        return json(200, {'ok': true});
      },
      messaging: messaging,
      links: links,
    );
    addTearDown(app.dispose);
    final stop = await startAppServices(app.container);
    addTearDown(stop);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    return app;
  }

  /// Waits (real time) until [done] holds: push registration runs in the background after sign-in.
  Future<void> waitFor(WidgetTester tester, bool Function() done) => tester.runAsync(() async {
    for (var i = 0; i < 200 && !done(); i++) {
      await Future<void>.delayed(const Duration(milliseconds: 10));
    }
  });

  bool registered(TestApp app) => app.adapter.to('/api/push/devices').isNotEmpty;

  Future<void> signIn(WidgetTester tester, TestApp app) async {
    await tester.runAsync(() => app.container.read(authControllerProvider).signInWithEmail('a@example.test', 'pw-123456'));
    await tester.pumpAndSettle();
  }

  testWidgets('a guest opens a product link: the product page opens, no sign-in asked', (tester) async {
    await start(tester);
    links.controller.add(Uri.parse('https://kinan.shop/p/lst_7'));
    await tester.pumpAndSettle();
    expect(find.byWidgetPredicate((w) => w is ProductScreen && w.listingId == 'lst_7'), findsOneWidget);
    expect(find.byType(SignInRequiredScreen), findsNothing);
  });

  testWidgets('a link that is not on the allowlist does nothing', (tester) async {
    await start(tester);
    links.controller.add(Uri.parse('https://evil.example/orders/1'));
    await tester.pumpAndSettle();
    expect(find.byType(ProductScreen), findsNothing);
    expect(find.byType(OrderDetailScreen), findsNothing);
    expect(find.byType(SignInRequiredScreen), findsNothing);
  });

  testWidgets('a guest taps a return notification: "sign in to view", then it opens after sign-in; push gets registered', (tester) async {
    final app = await start(tester);
    messaging.opened.add(const PushMessage(data: {'kind': 'rma', 'rma_code': 'RMA-1A2B3C4D', 'order_id': 'o1'}));
    await tester.pumpAndSettle();
    expect(find.byType(SignInRequiredScreen), findsOneWidget);

    await signIn(tester, app);
    expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
    expect(find.text('Return RMA-1A2B3C4D'), findsOneWidget);
    await waitFor(tester, () => registered(app));
    expect(app.adapter.to('/api/push/devices').single.data, containsPair('provider', 'fcm'));
  });

  testWidgets('signed in: consolidation and tracking taps open directly', (tester) async {
    final app = await start(tester);
    await signIn(tester, app);
    messaging.opened.add(const PushMessage(data: {'kind': 'group', 'group_code': 'GRP-7KQ2XZ'}));
    await tester.pumpAndSettle();
    // A group without an order opens the customer's orders (the group's parcels are shown on each order).
    expect(find.byType(OrdersScreen), findsOneWidget);
    messaging.opened.add(
      const PushMessage(data: {'kind': 'tracking', 'order_id': 'o9', 'carrier': '4PX', 'tracking_number': '4PX0012345'}),
    );
    await tester.pumpAndSettle();
    expect(find.byWidgetPredicate((w) => w is OrderDetailScreen && w.orderId == 'o9'), findsOneWidget);
    expect(find.text('Order O9'), findsOneWidget);
  });

  testWidgets('cold start: the tap that launched the app opens once the first screen is up', (tester) async {
    messaging = FakeMessaging()..initial = const PushMessage(data: {'kind': 'product', 'listing_id': 'lst_cold'});
    links = FakeLinks();
    final app = TestApp((o, _) => json(200, {}), messaging: messaging, links: links);
    addTearDown(app.dispose);
    final stop = await startAppServices(app.container);
    addTearDown(stop);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    expect(find.byWidgetPredicate((w) => w is ProductScreen && w.listingId == 'lst_cold'), findsOneWidget);
  });

  testWidgets('foreground notification on an open app: banner with "View" opens the route', (tester) async {
    final app = await start(tester);
    await signIn(tester, app);
    messaging.foreground.add(const PushMessage(title: 'Shipped', body: 'Order o3', data: {'kind': 'order', 'order_id': 'o3'}));
    await tester.pumpAndSettle(); // banner fully slid in
    expect(find.text('Shipped\nOrder o3'), findsOneWidget);
    await tester.tap(find.text('View'));
    await tester.pumpAndSettle();
    expect(find.text('Order O3'), findsWidgets);
    expect(find.byWidgetPredicate((w) => w is OrderDetailScreen && w.orderId == 'o3'), findsOneWidget);
  });

  testWidgets('sign-out removes this phone\'s push token BEFORE the session ends, then drops it locally', (tester) async {
    final app = await start(tester);
    await signIn(tester, app);
    await waitFor(tester, () => registered(app));
    await tester.runAsync(() => app.container.read(authControllerProvider).signOut());
    await tester.pumpAndSettle();
    final paths = app.adapter.calls.map((c) => '${c.method} ${c.path}').toList();
    final del = paths.indexOf('DELETE /api/push/devices');
    expect(del, greaterThanOrEqualTo(0));
    expect(del, lessThan(paths.indexOf('POST /api/auth/logout')));
    expect(app.adapter.to('/api/push/devices').last.headers['Authorization'], 'Bearer tok_u1');
    expect(messaging.deletes, 1);
  });

  testWidgets('turning notifications off unregisters the current device', (tester) async {
    final app = await start(tester);
    await signIn(tester, app);
    await waitFor(tester, () => registered(app));
    await tester.runAsync(() => app.container.read(pushChoiceProvider.notifier).change(false));
    await tester.pumpAndSettle(); // let the bell's request finish
    expect(app.container.read(pushChoiceProvider), isFalse);
    expect(app.container.read(pushNotificationServiceProvider)?.registeredToken, isNull);
  });
}
