// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/features/catalog/presentation/photo_screen.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/features/cart_checkout/presentation/checkout_screen.dart';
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

  Future<TestApp> start(
    WidgetTester tester, {
    Map<String, dynamic>? home,
    List<String?>? sorts,
    bool? googleNative,
    Map<String, dynamic>? deals,
  }) async {
    final app = TestApp((o, _) {
      final route = '${o.method} ${o.uri.path}';
      if (route == 'GET /api/buyer/addresses') {
        return json(200, {
          'addresses': [
            {'id': 'a', 'name': 'Ada', 'line1': '12 Road', 'country_code': 'GB', 'city': 'London'},
          ],
        });
      }
      if (route == 'POST /api/track') {
        if ((o.data as Map<String, dynamic>)['ref'] == 'BAD') return json(404, {'error': 'Order not found'});
        return json(200, {
          'ref': 'ABC12345',
          'status': 'shipped',
          'parcels': [
            {
              'label': 'Parcel',
              'track': {
                'events': [
                  {'text': 'In transit'},
                ],
              },
            },
          ],
        });
      }
      if (route == 'POST /api/search/image') return json(200, {'query': 'Lamp'});
      if (route == 'POST /api/search/image/products') {
        return json(200, {
          'items': [
            {'title': 'Blue lamp', 'ref': 'x', 'price_status': 'pending'},
          ],
        });
      }
      if (route == 'POST /api/search/image/quotes') {
        return json(200, {
          'quotes': [
            {'ref': 'x', 'price': 7.5, 'currency': 'GBP'},
          ],
        });
      }
      if (route == 'GET /api/shops' && o.uri.queryParameters['q'] == 'lamp') {
        return json(200, [
          {'id': 'sel_1', 'name': 'Lamp Studio'},
        ]);
      }
      if (route == 'GET /api/catalog') {
        sorts?.add(o.uri.queryParameters['sort']);
        return json(200, catalog);
      }
      if (route == 'GET /api/config/public') {
        return json(200, {
          'mobile_home': ?home,
          'deals': ?deals,
          'google_native': ?googleNative,
          'apple_signin': ?googleNative,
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

  testWidgets('mobile home shows the configured banner and uses the selected default sort', (tester) async {
    final sorts = <String?>[];
    await start(tester, home: {'en': 'Shop news', 'ar': 'أخبار', 'categories': false, 'sort': 'price_desc'}, sorts: sorts);
    expect(find.text('Shop news'), findsOneWidget);
    expect(find.byKey(const Key('home.banner')), findsOneWidget);
    expect(find.byKey(const Key('home.banner.shop')), findsNothing, reason: 'no deals or live campaign to open');
    expect(sorts.last, 'price_desc');
    expect(find.text('Desk lamp'), findsOneWidget);
  });

  testWidgets('home banner offers "Shop now" when there are deals, and it opens them', (tester) async {
    await start(
      tester,
      home: {'en': 'Winter picks', 'categories': false},
      deals: {
        'ids': ['lst_x'],
        'max_pct': 30,
      },
    );
    expect(find.byKey(const Key('home.banner.shop')), findsOneWidget);
    await tester.tap(find.byKey(const Key('home.banner.shop')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home.banner')), findsNothing, reason: 'the deals page is open');
  });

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
    expect(find.byKey(const Key('topbar.theme')), findsNothing, reason: 'light / dark lives in Account → Preferences only');
  });

  testWidgets('dark mode is switched in Account → Preferences', (tester) async {
    await start(tester);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    final theme = find.byKey(const Key('account.theme'));
    final page = find.ancestor(of: find.byKey(const Key('signin.email')), matching: find.byType(Scrollable)).first;
    await tester.scrollUntilVisible(theme, 200, scrollable: page);
    await tester.drag(page, const Offset(0, -200)); // clear of the bottom tab bar
    await tester.pumpAndSettle();
    expect(Theme.of(tester.element(theme)).brightness, Brightness.light);
    await tester.tap(theme);
    await tester.pumpAndSettle();
    expect(Theme.of(tester.element(theme)).brightness, Brightness.dark);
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

  testWidgets('Google and Apple sign-in are hidden while the server cannot check them (google_native / apple_signin false)', (
    tester,
  ) async {
    await start(tester, googleNative: false);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('signin.google')), findsNothing);
    expect(find.byKey(const Key('signin.apple')), findsNothing);
    expect(find.text('or with email'), findsNothing, reason: 'no divider without a provider button');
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

  testWidgets('checkout selects saved address without starting payment', (tester) async {
    final app = await start(tester);
    await app.container
        .read(sessionProvider.notifier)
        .signedIn(const SessionUser(id: 'u', email: 'a@example.test', name: 'Ada', role: 'buyer'));
    await tester.pumpAndSettle();
    Navigator.of(tester.element(find.byType(KBrand).first)).push(CheckoutScreen.route()).ignore();
    await tester.pumpAndSettle();
    await tester.tap(find.text('12 Road · London'));
    await tester.pumpAndSettle();
    expect(find.text('12 Road'), findsOneWidget);
    expect(find.byKey(const Key('checkout.pay')), findsOneWidget);
    expect(app.adapter.to('/api/buyer/checkout'), isEmpty);
  });

  testWidgets('guest tracking validates, handles missing order and shows events', (tester) async {
    final app = await start(tester);
    await tester.tap(find.byKey(const Key('tab.orders')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Track order'));
    await tester.pumpAndSettle();
    Future<void> submit() async {
      await tester.tap(find.byKey(const Key('track.submit')));
      await tester.pumpAndSettle();
    }

    await submit();
    expect(app.adapter.to('/api/track'), isEmpty);
    await tester.enterText(find.byKey(const Key('track.email')), 'user@example.test');
    await tester.enterText(find.byKey(const Key('track.ref')), 'BAD');
    await submit();
    expect(find.text('Order not found'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('track.ref')), 'ABC12345');
    await submit();
    expect(find.text('In transit'), findsOneWidget);
    expect(app.adapter.to('/api/track').last.data, {'ref': 'ABC12345', 'email': 'user@example.test'});
  });

  testWidgets('photo results decode the quote for each product', (tester) async {
    final app = await start(tester);
    expect(find.byKey(const Key('search.photo')), findsOneWidget);
    Navigator.of(tester.element(find.byType(KBrand).first))
        .push(
          MaterialPageRoute<void>(
            builder: (_) => const PhotoScreen(image: 'fixture', small: 'small'),
          ),
        )
        .ignore();
    await tester.pumpAndSettle();
    expect(find.text('Blue lamp'), findsOneWidget);
    expect(find.textContaining('7.50', findRichText: true), findsWidgets);
    expect(app.adapter.to('/api/search/image/quotes').single.data, {
      'refs': ['x'],
    });
  });

  testWidgets('typing shows matching shops below search', (tester) async {
    await start(tester);
    await tester.enterText(find.byKey(const Key('search.field')), 'lamp');
    await tester.pumpAndSettle();
    expect(find.text('Lamp Studio'), findsOneWidget);
  });
}
