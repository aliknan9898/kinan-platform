// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The cart against answers captured from the real backend (local QA database).
void main() {
  Object fixture(String name) => jsonDecode(File('test/fixtures/qa/$name.json').readAsStringSync()) as Object;
  const line = CartLine(listingId: 'lst_qa1', mpSkuId: 'v_R8dQ0lDPHp4FGLmT', qty: 2, title: 'Linen cushion cover');

  Future<TestApp> openCart(WidgetTester tester, {String? country, Map<String, Object?>? check}) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/catalog/lst_qa1' => json(200, fixture('product_qa1')),
        'GET /api/config/public' => json(200, fixture('config_public')),
        'POST /api/v1/checkout/estimate-shipping' => json(200, fixture('estimate_qa1_gb_qty2')),
        'POST /api/cart/check' => json(200, check ?? {'ok': true, 'lines': <Object>[]}),
        _ => json(200, {'items': <Object>[]}),
      },
    );
    addTearDown(app.dispose);
    if (country != null) app.container.read(deliveryCountryProvider.notifier).set(country);
    await tester.binding.setSurfaceSize(const Size(400, 1400));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    await app.container.read(cartControllerProvider.notifier).add(line);
    await tester.tap(find.byKey(const Key('tab.cart')));
    await tester.pumpAndSettle();
    return app;
  }

  KButton checkout(WidgetTester tester) => tester.widget<KButton>(find.byKey(const Key('cart.checkout')));

  testWidgets('no country: subtotal, shipping at checkout, total "+ shipping"', (tester) async {
    await openCart(tester);
    expect(find.text('2 items'), findsOneWidget);
    expect(find.byKey(const Key('topbar.back')), findsNothing, reason: 'a tab root has no back arrow, like the website');
    expect(find.text('\$35.98'), findsWidgets);
    expect(find.text('At checkout'), findsOneWidget);
    expect(find.text('\$35.98 + shipping'), findsOneWidget);
    expect(checkout(tester).onPressed, isNotNull);
  });

  testWidgets('with a country: shipping from the estimate, delivered total and the parcel groups', (tester) async {
    await openCart(tester, country: 'GB');
    expect(find.text('Shipping to United Kingdom'), findsOneWidget);
    expect(find.text('\$12.50'), findsOneWidget);
    expect(find.text('\$48.48'), findsOneWidget);
    expect(find.textContaining('Warehouse delivery · 8–14 days'), findsOneWidget);
  });

  testWidgets('a line that cannot go to the country shows why and holds checkout', (tester) async {
    await openCart(
      tester,
      country: 'GB',
      check: {
        'ok': false,
        'lines': [
          {'listing_id': 'lst_qa1', 'mp_sku_id': 'v_R8dQ0lDPHp4FGLmT', 'ok': false, 'reason': 'over_limit'},
        ],
      },
    );
    expect(find.text('Delivery to this country takes longer than we allow.'), findsOneWidget);
    expect(find.byKey(const Key('cart.blocked')), findsOneWidget);
    expect(checkout(tester).onPressed, isNull);
  });
}
