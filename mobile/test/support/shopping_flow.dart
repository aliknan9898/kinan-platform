// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';

import 'fake_http.dart';
import 'test_app.dart';

void shoppingFlow() {
  testWidgets('home to checkout, stopping before order placement', (tester) async {
    final product = {
      'id': 'lst_1',
      'title': 'Desk lamp',
      'currency': 'USD',
      'min_price': 20,
      'images': <String>[],
      'skus': [
        {'mp_sku_id': 'v_1', 'price': 20, 'stock': 9, 'in_stock': true},
      ],
    };
    final app = TestApp(
      (o, _) => switch (o.uri.path) {
        '/api/catalog' => json(200, {
          'items': [product],
          'total': 1,
        }),
        '/api/catalog/lst_1' => json(200, product),
        '/api/cart/check' => json(200, {'ok': true, 'lines': []}),
        _ => json(200, {'items': [], 'reviews': [], 'count': 0}),
      },
      session: const AuthTokens(accessToken: 'fixture'),
    );
    addTearDown(app.dispose);
    await app.container
        .read(sessionProvider.notifier)
        .signedIn(const SessionUser(id: 'u', email: 'a@example.test', name: 'Ada', role: 'buyer'));
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    Future<void> tap(String key) async {
      final f = find.byKey(Key(key));
      if (f.evaluate().isEmpty) {
        await tester.scrollUntilVisible(
          f,
          220,
          scrollable: find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down).first,
          maxScrolls: 12,
        );
      }
      await tester.ensureVisible(f);
      await tester.pumpAndSettle();
      await tester.tap(f);
      await tester.pumpAndSettle();
    }

    await tap('product.lst_1');
    await tap('product.add');
    await tap('tab.cart');
    expect(find.byKey(const Key('cart.line.lst_1|v_1')), findsOneWidget);
    await tap('cart.checkout');
    expect(find.byKey(const Key('checkout.pay')), findsOneWidget);
    expect(app.adapter.to('/api/buyer/checkout'), isEmpty);
  });
}
