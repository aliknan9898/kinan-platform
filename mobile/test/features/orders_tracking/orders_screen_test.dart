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

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The website's orders list (`ordersList()` in public/shop.html).
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'Ali', role: 'buyer');

  Future<void> open(WidgetTester tester, List<Object> orders) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/buyer/orders' => json(200, orders),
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
}
