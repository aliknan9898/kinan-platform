// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart' show KButton;
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/features/account_compliance/presentation/account_screen.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/catalog/presentation/product_screen.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The product page against the real backend's answer for a seeded product (test/fixtures/qa, local QA backend).
void main() {
  Object fixture(String name) => jsonDecode(File('test/fixtures/qa/$name.json').readAsStringSync()) as Object;

  Future<TestApp> open(WidgetTester tester, {String? country, List<String>? calls, bool reviews = false}) async {
    final app = TestApp((o, _) {
      calls?.add('${o.method} ${o.uri.path}');
      return switch ('${o.method} ${o.uri.path}') {
        'GET /api/catalog/lst_qa1/together' when country == 'GB' => json(200, {
          'items': [
            {'id': 'lst_pair', 'title': 'Cushion insert', 'min_price': 4, 'currency': 'usd'},
          ],
        }),
        'GET /api/catalog/lst_qa1/reviews' when reviews => json(200, {
          'average': 1,
          'count': 1,
          'reviews': [
            {'id': 'rev_1', 'name': 'Sara', 'rating': 1, 'text': 'Bad words', 'photos': <Object>[], 'at': 1760000000000},
          ],
        }),
        'POST /api/reports' => json(200, {'ok': true}),
        'GET /api/catalog/lst_qa1' => json(200, fixture('product_qa1')),
        'GET /api/catalog/lst_qa1/delivery' => json(200, fixture('delivery_qa1')),
        'GET /api/config/public' => json(200, fixture('config_public')),
        'POST /api/shipping/quote' => json(200, fixture('quote_qa1_gb_qty2')),
        'POST /api/country/confirm' => json(200, {'ok': true}),
        _ => json(200, {'items': <Object>[], 'reviews': <Object>[], 'count': 0}),
      };
    });
    addTearDown(app.dispose);
    if (country != null) app.container.read(deliveryCountryProvider.notifier).set(country);
    await tester.binding.setSurfaceSize(const Size(400, 2400));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    tester.state<NavigatorState>(find.byType(Navigator).first).push(ProductScreen.route('lst_qa1'));
    await tester.pumpAndSettle();
    return app;
  }

  testWidgets('the product and each review can be reported', (tester) async {
    final app = await open(tester, reviews: true);
    Future<void> report(String key, String reason, {String note = ''}) async {
      await tester.ensureVisible(find.byKey(Key(key)));
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
      expect(tester.widget<KButton>(find.byKey(const Key('report.send'))).onPressed, isNull, reason: 'a reason first');
      await tester.tap(find.byKey(Key('report.$reason')));
      if (note.isNotEmpty) await tester.enterText(find.byKey(const Key('report.note')), note);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('report.send')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('report.title')), findsNothing);
    }

    expect(tester.getSize(find.byKey(const Key('review.report.rev_1'))), const Size(48, 48));
    await report('review.report.rev_1', 'offensive', note: ' rude ');
    await report('product.report', 'illegal');
    expect(
      [for (final r in app.adapter.to('/api/reports')) r.data],
      [
        {'kind': 'review', 'id': 'rev_1', 'reason': 'offensive', 'note': 'rude'},
        {'kind': 'product', 'id': 'lst_qa1', 'reason': 'illegal'},
      ],
    );
  });

  testWidgets('without a country: product price only, the country button, the website option groups', (tester) async {
    await open(tester);
    expect(find.byKey(const Key('product.title')), findsOneWidget);
    expect(find.text('Linen cushion cover, 45 × 45 cm'), findsOneWidget);
    expect(find.textContaining('Casanova Home'), findsWidgets);
    expect(find.text('Product price · shipping excluded'), findsOneWidget);
    expect(find.byKey(const Key('product.country')), findsOneWidget);
    expect(find.byKey(const Key('option.0.Olive')), findsOneWidget);
    expect(find.text('In stock'), findsOneWidget, reason: 'stock 25 is not below 20, so not "Only N left"');
  });

  testWidgets('with a country: delivered price from the shipping quote and the shipping panel', (tester) async {
    final calls = <String>[];
    await open(tester, country: 'GB', calls: calls);
    expect(calls, contains('POST /api/shipping/quote'));
    expect(calls, contains('GET /api/catalog/lst_qa1/together'));
    expect(find.text('Bought together'), findsOneWidget);
    expect(find.textContaining(' USD'), findsWidgets);
    expect(find.text('including shipping'), findsOneWidget);
    expect(find.text('Preparing your order'), findsOneWidget);
    expect(find.byKey(const Key('product.landed')), findsOneWidget);
    expect(find.textContaining('Item \$17.99 + shipping \$12.50'), findsOneWidget);
    expect(find.textContaining('11–15 days'), findsOneWidget, reason: '8–14 transit + 3 preparing, capped at 15');
    expect(find.text('\$30.49'), findsOneWidget);
    expect(find.byKey(const Key('product.country')), findsNothing);
  });

  testWidgets('add to cart puts the chosen option in the cart; Save sends a guest to sign in', (tester) async {
    final app = await open(tester);
    await tester.tap(find.byKey(const Key('option.0.Olive')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.add')));
    await tester.pumpAndSettle();
    final lines = app.container.read(cartControllerProvider).lines;
    expect(lines.single.listingId, 'lst_qa1');
    expect(lines.single.mpSkuId, 'v_zNd-ajKwka52qKHV');
    await tester.tap(find.byKey(const Key('product.save')));
    await tester.pumpAndSettle();
    expect(find.byType(AccountScreen), findsOneWidget);
  });

  test('option-group names follow the website in Arabic and stay as written otherwise', () {
    expect(optionName('Colour', 'ar'), 'اللون');
    expect(optionName(' Plug type ', 'ar'), 'نوع القابس');
    expect(optionName('Fit', 'ar'), 'Fit');
    expect(optionName('Colour', 'en'), 'Colour');
  });
}
