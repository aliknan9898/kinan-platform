// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:kinan_shop/core/ui/widgets.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/catalog/presentation/product_screen.dart';

import '../support/fake_http.dart';
import '../support/test_app.dart';

void main() {
  final catalog = {
    'total': 1,
    'items': [
      {'id': 'lst_1', 'title': 'Desk lamp', 'title_ar': 'مصباح مكتب', 'currency': 'USD', 'min_price': 20, 'images': <Object>[]},
    ],
  };

  Future<TestApp> start(WidgetTester tester) async {
    final app = TestApp((o, _) {
      final route = '${o.method} ${o.uri.path}';
      if (route == 'GET /api/catalog') return json(200, catalog);
      if (route == 'GET /api/config/public') {
        return json(200, {
          'fx': {
            'base': 'USD',
            'rates': {'EUR': 0.5},
          },
        });
      }
      return json(200, {'items': <Object>[]});
    });
    addTearDown(app.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    return app;
  }

  test('prices: symbol first, two decimals, Latin digits', () {
    expect(formatMoney(const Money(4900, 'EUR')), '€49.00');
    expect(formatMoney(const Money(125000, 'GBP')), '£1,250.00');
  });

  testWidgets('a guest lands on the catalogue with the website header and its four tabs, no sign-in asked', (tester) async {
    await start(tester);
    expect(find.byType(KBrand), findsOneWidget);
    expect(find.text('Desk lamp'), findsOneWidget);
    expect(find.byKey(const Key('search.field')), findsOneWidget);
    expect(find.byKey(const Key('country.chip')), findsOneWidget);
    expect(find.text('Product price · shipping excluded'), findsWidgets, reason: 'no delivery country chosen yet');
    for (final k in ['tab.shop', 'tab.cart', 'tab.orders', 'tab.account']) {
      expect(find.byKey(Key(k)), findsOneWidget);
    }
    expect(find.byKey(const Key('signin.google')), findsNothing);
  });

  testWidgets('empty cart offers to start shopping; the account tab offers sign-in to a guest', (tester) async {
    await start(tester);
    await tester.tap(find.byKey(const Key('tab.cart')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('cart.empty')), findsOneWidget);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('signin.google')), findsOneWidget);
    expect(find.byKey(const Key('signin.email')), findsOneWidget);
  });

  testWidgets('a guest with items reaches checkout and is asked to sign in there, not before', (tester) async {
    final app = await start(tester);
    await app.container.read(cartControllerProvider.notifier).add(const CartLine(listingId: 'lst_1', mpSkuId: 'v_1', qty: 1));
    await tester.tap(find.byKey(const Key('tab.cart')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('cart.line.lst_1|v_1')), findsOneWidget);
    await tester.tap(find.byKey(const Key('cart.checkout')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('signin.google')), findsOneWidget);
    expect(find.byKey(const Key('checkout.pay')), findsNothing);
  });

  testWidgets('opening a product from the catalogue shows the product page', (tester) async {
    await start(tester);
    await tester.tap(find.byKey(const Key('product.lst_1')));
    await tester.pumpAndSettle();
    expect(find.byType(ProductScreen), findsOneWidget);
  });
}
