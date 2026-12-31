// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_seller/features/account/presentation/account_screen.dart';
import 'package:kinan_seller/features/dashboard/presentation/dashboard_screen.dart';
import 'package:kinan_seller/features/earnings/domain/statement_period.dart';
import 'package:kinan_seller/features/earnings/presentation/earnings_screen.dart';
import 'package:kinan_seller/features/orders/presentation/orders_screen.dart';
import 'package:kinan_seller/features/products/presentation/manual_product_screen.dart';
import 'package:kinan_seller/features/products/presentation/product_prices_screen.dart';
import 'package:kinan_seller/features/products/products_module.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/fixtures.dart';
import '../support/seller_test_app.dart';

/// Taps [target] after scrolling it clear of the bottom tab bar.
Future<void> tapClear(WidgetTester tester, Finder target) async {
  // A field that was just typed in is still scrolling itself into view: let it finish first.
  await tester.pumpAndSettle();
  // Lazily built lists: scroll until the target exists before centring it.
  for (final dy in [-200.0, 200.0]) {
    if (target.evaluate().isNotEmpty) break;
    await tester.dragUntilVisible(target, find.byType(Scrollable).last, Offset(0, dy), maxIteration: 30);
  }
  await Scrollable.ensureVisible(tester.element(target), alignment: 0.5);
  await tester.pumpAndSettle();
  expect(target.hitTestable(), findsOneWidget);
  await tester.tap(target);
}

/// Builds [target] inside the lazily built list of screen [T]: scrolls down, or back up when it is above.
Future<void> reveal<T>(WidgetTester tester, Finder target, {bool up = false}) async {
  await tester.scrollUntilVisible(target, up ? -300 : 300, scrollable: inTab<T>());
  await tester.pumpAndSettle();
}

/// Taps [target] inside the lazily built list of pushed screen [T] (no tab bar there), scrolling it into view first.
Future<void> tapIn<T>(WidgetTester tester, Finder target, {bool up = false}) async {
  await reveal<T>(tester, target, up: up);
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
}

Future<void> tapSave(WidgetTester tester) => tapClear(tester, find.byKey(const Key('settings.save')));

/// The vertical list of one tab (the shell keeps every tab alive in an IndexedStack).
Finder inTab<T>() => find.descendant(of: find.byType(T), matching: find.byType(Scrollable)).first;

Map<String, dynamic> body(Object? data) => data is String ? jsonDecode(data) as Map<String, dynamic> : data! as Map<String, dynamic>;

Future<void> checkNarrow(WidgetTester tester) async {
  try {
    await tester.binding.setSurfaceSize(const Size(320, 2200));
    for (final scale in [1.3, 2.0]) {
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    }
  } finally {
    tester.platformDispatcher.clearTextScaleFactorTestValue();
    await tester.binding.setSurfaceSize(const Size(400, 900));
    await tester.pumpAndSettle();
  }
}

void main() {
  testWidgets('Add product opens existing choices without leaving Products', (tester) async {
    final app = SellerTestApp(
      backend(),
      language: 'ar',
      session: const AuthTokens(accessToken: 'fixture'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.binding.setSurfaceSize(const Size(320, 800));
    await tester.pumpAndSettle();
    for (final key in ['tab.products', 'products.add']) {
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
    }
    for (final key in ['add.link', 'add.catalog', 'add.manual', 'add.csv']) {
      expect(find.byKey(Key(key)), findsOneWidget);
    }
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('products.add')), findsOneWidget);
    expect(app.opened, isEmpty);
    expect(app.adapter.calls.every((call) => call.method == 'GET'), isTrue);
  });

  testWidgets('the header has no theme switch; the shop button opens account without a request', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'fixture'));
    addTearDown(app.dispose);
    await app.pump(tester);
    final before = app.adapter.calls.length;
    // Light / dark lives in Account → Preferences only.
    expect(find.byKey(const Key('header.theme')), findsNothing);
    expect(find.byIcon(Icons.dark_mode_outlined), findsNothing);
    await tester.tap(find.byKey(const Key('header.shop')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('account.settings')), findsOneWidget);
    expect(app.adapter.calls, hasLength(before));
  });

  testWidgets('the store icon in the header opens Kinan Shop (/shop), without a request', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'fixture'));
    addTearDown(app.dispose);
    await app.pump(tester);
    final before = app.adapter.calls.length;
    final icon = find.byKey(const Key('header.kinanShop'));
    expect(icon, findsOneWidget);
    expect(find.byTooltip('Kinan Shop'), findsOneWidget);
    await tester.tap(icon);
    await tester.pumpAndSettle();
    expect(app.opened, ['/shop']);
    expect(app.adapter.calls, hasLength(before));
  });

  testWidgets('light / dark is chosen in Account → Preferences and saved', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'fixture'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('account.avatar')), findsOneWidget);
    final prefs = find.byKey(const Key('account.prefs'));
    await tester.scrollUntilVisible(prefs, 200, scrollable: inTab<AccountScreen>());
    await tapClear(tester, prefs);
    await tester.pumpAndSettle();
    final theme = find.byKey(const Key('account.theme'));
    await tester.scrollUntilVisible(theme, 200, scrollable: inTab<AccountScreen>());
    await tapClear(tester, find.descendant(of: theme, matching: find.text('Dark')));
    await tester.pumpAndSettle();
    expect(app.preferences.values['kinan_theme'], 'dark');
    await tapClear(tester, find.descendant(of: theme, matching: find.text('Light')));
    await tester.pumpAndSettle();
    expect(app.preferences.values['kinan_theme'], 'light');
  });

  test('removal reuses the key on transport retry', () async {
    var attempts = 0;
    final app = SellerTestApp((o, _) => ++attempts == 1 ? offline(o) : json(200, {'removed': 1}));
    addTearDown(app.dispose);
    expect(await app.container.read(sellerProductsRepositoryProvider).remove(['p']), 1);
    final calls = app.adapter.to('/api/seller/products/remove');
    expect(calls, hasLength(2));
    expect(calls.first.headers['Idempotency-Key'], isNotEmpty);
    expect(calls.last.headers['Idempotency-Key'], calls.first.headers['Idempotency-Key']);
  });
  for (final status in [401, 403, 404, 409, 422, 429, 500, 503]) {
    test('seller removal fails closed on HTTP $status', () async {
      final app = SellerTestApp((o, _) => json(status, {'error': 'refused'}));
      addTearDown(app.dispose);
      await expectLater(app.container.read(sellerProductsRepositoryProvider).remove(['p']), throwsA(anything));
      expect(app.adapter.to('/api/seller/products/remove'), hasLength(1));
    });
  }

  testWidgets('signs in a seller with app=seller and opens the dashboard', (tester) async {
    final app = SellerTestApp(backend());
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.text('Sign in to sell on Kinan'), findsOneWidget);
    await checkNarrow(tester);
    await tester.enterText(find.byKey(const Key('signin.email')), ' shop@example.test ');
    await tester.enterText(find.byKey(const Key('signin.password')), 'secret-password');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    final login = app.adapter.to('/api/auth/login').single;
    expect(body(login.data), {'email': 'shop@example.test', 'password': 'secret-password', 'app': 'seller'});
    expect((await app.tokens.read())?.accessToken, 'tok-1');
    expect(find.byKey(const Key('kpi.0')), findsOneWidget);
    expect(find.text('Test Shop'), findsWidgets);
  });

  testWidgets('keyboard submissions cannot create concurrent sessions', (tester) async {
    final app = SellerTestApp(backend());
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.enterText(find.byKey(const Key('signin.email')), 'shop@example.test');
    final field = find.byKey(const Key('signin.password'));
    await tester.enterText(field, 'example123');
    final submit = tester.widget<TextField>(find.descendant(of: field, matching: find.byType(TextField))).onSubmitted!;
    submit('');
    submit('');
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/auth/login'), hasLength(1));
  });

  testWidgets('restoring a customer revokes and erases the rejected session', (tester) async {
    final app = SellerTestApp(
      backend(user: sellerUser(role: 'customer')),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
    expect(await app.tokens.read(), isNull);
    expect(app.adapter.to('/api/seller/me'), isEmpty);
  });

  testWidgets('a customer account is refused and its session is not kept', (tester) async {
    final app = SellerTestApp(backend(user: sellerUser(role: 'customer')));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.enterText(find.byKey(const Key('signin.email')), 'buyer@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'secret-password');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    expect(find.text('This is not a seller account. Customers shop at the Kinan store.'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    final logout = app.adapter.to('/api/auth/logout').single;
    expect(logout.headers['Authorization'], 'Bearer tok-1');
  });

  testWidgets('a temporary password must be changed first', (tester) async {
    var changed = false;
    final app = SellerTestApp(
      backend(
        user: sellerUser(mustChange: true),
        extra: (o) {
          if (o.uri.path == '/api/seller/password') {
            changed = true;
            return json(200, {'ok': true});
          }
          return null;
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await checkNarrow(tester);
    expect(find.byKey(const Key('np.save')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('np.current')), 'temporary-1');
    await tester.enterText(find.byKey(const Key('np.new')), 'short');
    await tester.enterText(find.byKey(const Key('np.again')), 'short');
    await tester.tap(find.byKey(const Key('np.save')));
    await tester.pumpAndSettle();
    expect(changed, isFalse, reason: 'fewer than 10 characters is refused locally');
    await tester.enterText(find.byKey(const Key('np.new')), 'a-new-password-1');
    await tester.enterText(find.byKey(const Key('np.again')), 'a-new-password-1');
    await tester.tap(find.byKey(const Key('np.save')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.to('/api/seller/password').single.data), {'current': 'temporary-1', 'password': 'a-new-password-1'});
    expect(find.byKey(const Key('kpi.0')), findsOneWidget);
  });

  testWidgets('new Seller Terms are accepted before the shop opens', (tester) async {
    var accepted = false;
    final app = SellerTestApp(
      backend(
        extra: (o) {
          if (o.uri.path == '/api/seller/terms') {
            accepted = true;
            return json(200, {'ok': true});
          }
          if (o.uri.path == '/api/seller/me') return json(200, shop(termsOk: accepted));
          return null;
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await checkNarrow(tester);
    expect(find.byKey(const Key('terms.accept')), findsOneWidget);
    await tester.tap(find.byKey(const Key('terms.check')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('terms.accept')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.to('/api/seller/terms').single.data), {'accept': true});
    expect(find.byKey(const Key('kpi.0')), findsOneWidget);
  });

  testWidgets('an unverified shop is sent to the website identity check', (tester) async {
    final app = SellerTestApp(
      backend(shopJson: shop(status: 'pending')),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await checkNarrow(tester);
    expect(find.text('Confirm who you are'), findsOneWidget);
    await tester.tap(find.byKey(const Key('verify.web')));
    expect(app.opened, ['/seller']);
  });

  testWidgets('a submitted verification shows the review notice without the website link', (tester) async {
    final app = SellerTestApp(
      backend(
        shopJson: shop(status: 'pending', verification: {'state': 'submitted'}),
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.byKey(const Key('verify.title')), findsOneWidget);
    expect(find.byKey(const Key('verify.web')), findsNothing);
    expect(find.byKey(const Key('kpi.0')), findsNothing);
  });

  testWidgets('select page removes only confirmed products in one keyed request', (tester) async {
    final app = SellerTestApp(
      backend(extra: (o) => o.uri.path == '/api/seller/products/remove' ? json(200, {'removed': 2}) : null),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    for (final key in ['tab.products', 'products.select', 'products.remove', 'product.remove.confirm']) {
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
    }
    final request = app.adapter.to('/api/seller/products/remove').single;
    expect(request.method, 'POST');
    expect(request.headers['Idempotency-Key'], isNotEmpty);
    expect(body(request.data), {
      'ids': ['p1', 'p2'],
    });
    expect(find.byKey(const Key('products.remove')), findsNothing);
  });

  testWidgets('products: pause a live product and remove one after confirming', (tester) async {
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('PATCH', '/api/seller/products/p1') => json(200, {'ok': true}),
          ('POST', '/api/seller/products/remove') => json(200, {'removed': 1}),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    expect(find.text('Blue mug p1'), findsOneWidget);
    expect(find.text(r'$9.99 – $14.50 · 2 options'), findsNWidgets(2));
    expect(find.byKey(const Key('product.p2.live')), findsOneWidget);
    await tester.tap(find.byKey(const Key('product.p1.pause')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.to('/api/seller/products/p1').single.data), {'status': 'paused'});
    await tester.ensureVisible(find.byKey(const Key('product.p2.remove')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.p2.remove')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.remove.confirm')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.to('/api/seller/products/remove').single.data), {
      'ids': ['p2'],
    });
  });

  testWidgets('v2 layout: five tabs in board order, welcome card with status, privacy note on an order', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    final xs = [
      for (final k in ['dashboard', 'orders', 'products', 'earnings', 'account']) tester.getCenter(find.byKey(Key('tab.$k'))).dx,
    ];
    expect(xs, orderedEquals([...xs]..sort()), reason: 'Home, Orders, Products, Earnings, More (left to right in English)');
    expect(find.byKey(const Key('tab.add')), findsNothing);
    expect(find.text('More'), findsOneWidget);
    expect(find.byKey(const Key('dashboard.welcome')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('dashboard.status')), matching: find.text('Active')), findsOneWidget);
    await tester.tap(find.byKey(const Key('tab.orders')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.ord_0000abcd1234')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('order.ord_0000abcd1234.privacy')), findsOneWidget);
    expect(find.textContaining('the buyer’s name and address are never shared'), findsOneWidget);
    await tester.tap(find.byKey(const Key('tab.earnings')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('earn.available')), findsOneWidget);
  });

  testWidgets('orders and earnings tabs show the server figures', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.orders')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('order.ord_0000abcd1234.revenue')), findsOneWidget);
    expect(find.textContaining('#ABCD1234'), findsOneWidget);
    await tester.tap(find.byKey(const Key('tab.earnings')));
    await tester.pumpAndSettle();
    expect(find.text(r'$25.50'), findsWidgets);
    expect(find.text(r'Sales: $19.50'), findsOneWidget);
    expect(find.byKey(const Key('entry.0')), findsOneWidget);
    expect(find.byKey(const Key('payout.0')), findsOneWidget);
    await tester.scrollUntilVisible(find.byKey(const Key('earnings.web')), 200, scrollable: inTab<EarningsScreen>());
    await tester.ensureVisible(find.byKey(const Key('earnings.web')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('earnings.web')));
    expect(app.opened, ['/seller#/earnings']);
  });

  testWidgets('sign out ends the session on the server and erases it from the phone', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byKey(const Key('account.signout')), 200, scrollable: inTab<AccountScreen>());
    await tester.ensureVisible(find.byKey(const Key('account.signout')));
    await tester.pumpAndSettle();
    await app.preferences.write('kinan_lang', 'ar');
    await app.preferences.write('kinan_theme', 'dark');
    await app.preferences.write('kinan_recent_q', 'lamp');
    expect(await app.profile.read(), isNotNull);
    await tester.tap(find.byKey(const Key('account.signout')));
    await tester.pumpAndSettle();
    // Personal data is erased; language and theme stay, like seller.html.
    expect(app.preferences.values, {'kinan_lang': 'ar', 'kinan_theme': 'dark'});
    expect(await app.profile.read(), isNull);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
    expect(await app.tokens.read(), isNull);
    expect(find.byKey(const Key('signin.submit')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('signin.email')), 'seller@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'example123');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/me'), hasLength(2));
    expect(find.byKey(const Key('kpi.0')), findsOneWidget);
  });

  testWidgets('Arabic runs right to left', (tester) async {
    final app = SellerTestApp(
      backend(),
      session: const AuthTokens(accessToken: 'tok-1'),
      language: 'ar',
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(Directionality.of(tester.element(find.byKey(const Key('kpi.0')))), TextDirection.rtl);
    expect(find.text('الطلبات'), findsWidgets);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.settings')));
    await tester.pumpAndSettle();
    expect(find.textContaining('نشط'), findsWidgets);
  });

  for (final lang in ['en', 'ar']) {
    for (final scale in [1.3, 2.0]) {
      testWidgets('320px seller tabs $lang at $scale', (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final app = SellerTestApp(
          backend(),
          language: lang,
          session: const AuthTokens(accessToken: 'tok-1'),
        );
        addTearDown(app.dispose);
        await app.pump(tester);
        await tester.binding.setSurfaceSize(const Size(320, 900));
        await tester.pumpAndSettle();
        for (final tab in ['dashboard', 'products', 'orders', 'earnings', 'account']) {
          await tester.tap(find.byKey(Key('tab.$tab')));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        }
      });
    }
  }

  testWidgets('dashboard shows the last 30 days like the website', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.text('Connect your supplier account'), findsOneWidget);
    expect(find.text('Sell on eBay'), findsOneWidget);
    expect(app.opened, isEmpty);
    expect(app.adapter.to('/api/seller/stats').single.data, isNull);
    await tester.scrollUntilVisible(find.byKey(const Key('dashboard.stats')), 200, scrollable: inTab<DashboardScreen>());
    expect(find.text(r'120 views · 3 orders · $59.97'), findsOneWidget);
    expect(find.text('3%'), findsOneWidget);
    expect(find.text('—'), findsOneWidget, reason: 'no conversion without views');
  });

  testWidgets('dashboard "Add product" offers the catalogue, a manual product, a link and a spreadsheet', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.scrollUntilVisible(find.byKey(const Key('dashboard.add')), 200, scrollable: inTab<DashboardScreen>());
    await tester.tap(find.byKey(const Key('dashboard.add')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('add.catalog')), findsOneWidget);
    expect(find.byKey(const Key('add.manual')), findsOneWidget);
    expect(find.byKey(const Key('add.link')), findsOneWidget);
    expect(find.byKey(const Key('add.csv')), findsOneWidget);
  });

  testWidgets('the dashboard still works when the numbers cannot be loaded', (tester) async {
    final app = SellerTestApp(
      backend(extra: (o) => o.uri.path == '/api/seller/stats' ? json(500, {'error': 'boom'}) : null),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.byKey(const Key('kpi.0')), findsOneWidget);
    expect(find.byKey(const Key('dashboard.stats')), findsNothing);
  });

  testWidgets('pulling down in Account reloads shop data', (tester) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'tok-1'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    await tester.drag(inTab<AccountScreen>(), const Offset(0, 500));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/me'), hasLength(2));
  });

  testWidgets('shop settings: validates, then saves the website fields', (tester) async {
    Object? sent;
    final app = SellerTestApp(
      backend(
        extra: (o) {
          if (o.method == 'PATCH' && o.uri.path == '/api/seller/me') {
            sent = body(o.data);
            return json(200, {...shop(), 'shop_name': 'New Name'});
          }
          return null;
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.account')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Shop settings'));
    await tester.pumpAndSettle();
    await checkNarrow(tester);
    expect(find.text('Commission: 20% of profit (8% of the price on products you ship yourself) · Status: active'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('settings.markup')), 'NaN');
    await tapSave(tester);
    await tester.pumpAndSettle();
    expect(find.text('Enter a markup from 0 to 500'), findsOneWidget);
    expect(sent, isNull);
    await tester.enterText(find.byKey(const Key('settings.markup')), '900');
    await tapSave(tester);
    await tester.pumpAndSettle();
    expect(find.text('Enter a markup from 0 to 500'), findsOneWidget);
    expect(sent, isNull);
    await tester.enterText(find.byKey(const Key('settings.markup')), '45');
    await tester.enterText(find.byKey(const Key('settings.name')), '  New Name ');
    await tapSave(tester);
    await tester.pumpAndSettle();
    expect(sent, {
      'shop_name': 'New Name',
      'description': 'Handmade mugs',
      'return_policy': 'Returns within 7 days if damaged.',
      'default_markup_pct': 45,
    });
    expect(find.text('Settings saved'), findsOneWidget);
  });

  testWidgets('cancelled orders (also when every purchase is cancelled) can be removed from the list', (tester) async {
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/seller/orders') => json(200, {
            'items': [
              order(),
              order(id: 'ord_00000000can1', status: 'cancelled'),
              {
                ...order(id: 'ord_00000000can2'),
                'purchases': [
                  {'status': 'TRADE_CANCEL'},
                ],
              },
            ],
            'page': 1,
            'pages': 1,
            'total': 3,
          }),
          ('POST', '/api/seller/orders/ord_00000000can1/hide') => json(200, {'ok': true}),
          ('POST', '/api/seller/orders/hide') => json(200, {'hidden': 2}),
          ('POST', '/api/seller/orders/hide-cancelled') => json(200, {'hidden': 2}),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.orders')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byKey(const Key('orders.cancelled')), 200, scrollable: inTab<SellerOrdersScreen>());
    await tester.tap(find.byKey(const Key('orders.cancelled')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('order.ord_00000000can2')), findsOneWidget);
    expect(find.byKey(const Key('order.ord_0000abcd1234.remove')), findsNothing, reason: 'open orders cannot be removed');
    for (final key in ['orders.select', 'orders.selected', 'orders.removeAll.confirm']) {
      await tester.ensureVisible(find.byKey(Key(key)));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
    }
    expect(body(app.adapter.to('/api/seller/orders/hide').single.data), {
      'ids': ['ord_00000000can1', 'ord_00000000can2'],
    });
    await tester.pump(const Duration(seconds: 6));
    await tester.ensureVisible(find.byKey(const Key('order.ord_00000000can1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.ord_00000000can1')));
    await tester.pumpAndSettle();
    await tapClear(tester, find.byKey(const Key('order.ord_00000000can1.remove')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/orders/ord_00000000can1/hide'), hasLength(1));
    expect(find.text('Removed from your list'), findsOneWidget);
    await tester.pump(const Duration(seconds: 6)); // the toast leaves (it covers the bottom of the list)
    await tester.pumpAndSettle();
    await tapClear(tester, find.byKey(const Key('orders.removeAll')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('orders.removeAll.confirm')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/orders/hide-cancelled'), hasLength(1));
    expect(find.text('2 removed from your list'), findsOneWidget);
  });

  testWidgets('account statement: a preset period is downloaded and handed to the share sheet', (tester) async {
    var pdf = true;
    final app = SellerTestApp(
      backend(
        extra: (o) => o.uri.path == '/api/seller/statement.pdf'
            ? ResponseBody.fromString(
                pdf ? '%PDF-1.4 test' : '<html>',
                200,
                headers: {
                  Headers.contentTypeHeader: [pdf ? 'application/pdf' : 'text/html'],
                },
              )
            : null,
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.earnings')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byKey(const Key('earnings.statement')), 200, scrollable: inTab<EarningsScreen>());
    await tapClear(tester, find.byKey(const Key('statement.lastMonth')));
    await tester.pumpAndSettle();
    await tapClear(tester, find.byKey(const Key('statement.download')));
    await tester.pumpAndSettle();
    final (from, to) = statementRange(StatementPeriod.lastMonth, DateTime.now());
    final call = app.adapter.to('/api/seller/statement.pdf').single;
    expect(call.query, {'from': isoDay(from), 'to': isoDay(to)});
    expect(call.headers['Authorization'], 'Bearer tok-1');
    expect(app.shared, [('Kinan-statement-${isoDay(from)}-${isoDay(to)}.pdf', 13)]);

    pdf = false; // a web page instead of the PDF is refused, never shared
    await tapClear(tester, find.byKey(const Key('statement.download')));
    await tester.pumpAndSettle();
    expect(app.shared, hasLength(1));
    expect(find.text('Could not make the statement'), findsOneWidget);
  });

  testWidgets('order messages: the thread opens, an empty reply is not sent, a retry keeps its key', (tester) async {
    const id = 'ord_0000abcd1234';
    final thread = <Map<String, dynamic>>[
      {'id': 'm1', 'order_id': id, 'thread': 'sel_1', 'from': 'buyer', 'name': 'Sara', 'text': 'Is it blue?', 'at': 1767225600000},
    ];
    var posts = 0;
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/seller/orders/$id/messages') => json(200, thread),
          ('POST', '/api/seller/orders/$id/messages') when ++posts == 1 => json(429, {'error': 'Too many messages — please wait a little'}),
          ('POST', '/api/seller/orders/$id/messages') => () {
            final m = {
              'id': 'm2',
              'order_id': id,
              'thread': 'sel_1',
              'from': 'seller',
              'name': 'Kinan Test',
              'text': body(o.data)['text'],
              'at': 1767229200000,
            };
            thread.add(m);
            return json(200, m);
          }(),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.orders')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('order.$id')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/orders/$id/messages'), isEmpty, reason: 'the thread loads only when opened');
    await tapClear(tester, find.byKey(const Key('order.$id.messages')));
    await tester.pumpAndSettle();
    await checkNarrow(tester);
    expect(find.text('Is it blue?'), findsOneWidget);
    expect(find.textContaining('Sara', findRichText: true), findsOneWidget);

    await tapClear(tester, find.byKey(const Key('order.$id.send')));
    await tester.pumpAndSettle();
    expect(app.adapter.calls.where((c) => c.method == 'POST'), isEmpty, reason: 'nothing to send');

    await tester.enterText(find.byKey(const Key('order.$id.message')), '  Yes, navy blue  ');
    await tapClear(tester, find.byKey(const Key('order.$id.send')));
    await tester.pumpAndSettle();
    expect(find.text('Too many messages — please wait a little'), findsOneWidget);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    await tapClear(tester, find.byKey(const Key('order.$id.send')));
    await tester.pumpAndSettle();

    final sent = app.adapter.calls.where((c) => c.method == 'POST').toList();
    expect(sent, hasLength(2));
    expect(body(sent.last.data), {'text': 'Yes, navy blue'});
    expect(sent.first.headers['Idempotency-Key'], isNotNull);
    expect(sent.last.headers['Idempotency-Key'], sent.first.headers['Idempotency-Key']);
    expect(find.text('Yes, navy blue'), findsOneWidget);
    expect(find.textContaining('You', findRichText: true), findsOneWidget);
    expect(tester.widget<TextField>(find.byKey(const Key('order.$id.message'))).controller!.text, isEmpty);
  });

  testWidgets('an expired session dismisses the pushed price editor', (tester) async {
    final app = SellerTestApp(
      backend(extra: (o) => o.uri.path == '/api/seller/products/p1' ? json(401, {'error': 'expired'}) : null),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    for (final key in ['tab.products', 'product.p1.edit']) {
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
    }
    expect(find.byType(ProductPricesScreen), findsNothing);
    expect(find.byKey(const Key('signin.submit')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    expect(await app.profile.read(), isNull);
  });

  testWidgets('failed price configuration does not start a second request', (tester) async {
    final app = SellerTestApp(
      backend(extra: (o) => o.uri.path == '/api/config/public' ? json(403, {'error': 'unavailable'}) : null),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    for (final key in ['tab.products', 'product.p1.edit']) {
      await tester.tap(find.byKey(Key(key)));
      await tester.pumpAndSettle();
    }
    expect(app.adapter.to('/api/seller/products/p1'), isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets('edit prices: cost, margin and markup like the website; only prices are sent', (tester) async {
    final full = {
      ...product(),
      'source': 'cj',
      'skus': [
        {'mp_sku_id': 's1', 'props': 'Colour:Blue', 'price': 9.99, 'cost_cny': 36, 'stock': 500},
        {'mp_sku_id': 's2', 'props': 'Colour:Red', 'price': 14.5, 'cost_cny': 50.4, 'stock': 12},
      ],
    };
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/config/public') => json(200, {
            'currency': 'usd',
            'cny_rate': 7.2,
            'aliexpress': {'import': false},
          }),
          ('GET', '/api/seller/products/p1') => json(200, full),
          ('PATCH', '/api/seller/products/p1') => json(200, full),
          ('POST', '/api/seller/products/p1/resync') => json(200, full),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.p1.edit')));
    await tester.pumpAndSettle();
    // ¥36 / 7.2 = $5.00 → margin round((9.99 - 5) / 9.99 * 100) = 50%.
    await checkNarrow(tester);
    expect(find.text(r'Supplier cost: ¥36 ($5.00)'), findsOneWidget);
    expect(find.text('Stock: 200+'), findsOneWidget);
    expect(tester.widget<Text>(find.byKey(const Key('prices.margin.0'))).data, '50%');
    // B5, like the server's ledger: commission 20% of the $4.99 profit = $1.00; net $3.99 of $9.99 = 39.9%.
    expect(tester.widget<Text>(find.byKey(const Key('prices.commission.0'))).data, r'Kinan commission (20%): $1.00');
    expect(tester.widget<Text>(find.byKey(const Key('prices.netAmount.0'))).data, r'+$3.99 (39.9%)');

    await tester.enterText(find.byKey(const Key('prices.price.0')), '5');
    await tester.pump();
    expect(tester.widget<Text>(find.byKey(const Key('prices.margin.0'))).data, '0%');
    await tester.enterText(find.byKey(const Key('prices.price.0')), '');
    await tapClear(tester, find.byKey(const Key('prices.save')));
    await tester.pumpAndSettle();
    expect(find.text('Every option needs a price.'), findsOneWidget);
    expect(app.adapter.calls.where((c) => c.method == 'PATCH'), isEmpty);

    // Shop markup 30%: $5.00 × 1.3 = $6.50; ¥50.4 / 7.2 = $7.00 × 1.3 = $9.10.
    await tapClear(tester, find.byKey(const Key('prices.applyMarkup')));
    await tester.pump();
    expect(tester.widget<TextField>(find.byKey(const Key('prices.price.1'))).controller!.text, '9.10');
    await tester.enterText(find.byKey(const Key('prices.price.1')), '12,5');
    await tapClear(tester, find.byKey(const Key('prices.refresh')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/products/p1/resync'), hasLength(1));
    expect(find.text('Cost and stock updated'), findsOneWidget);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    // The form is rebuilt from the refreshed product.
    expect(tester.widget<TextField>(find.byKey(const Key('prices.price.1'))).controller!.text, '14.50');
    await tester.enterText(find.byKey(const Key('prices.price.1')), '12,5');
    await tapClear(tester, find.byKey(const Key('prices.save')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.calls.singleWhere((c) => c.method == 'PATCH').data), {
      'prices': {'s1': 9.99, 's2': 12.5},
    });
    expect(find.byType(ProductPricesScreen), findsNothing, reason: 'closes after saving');
    expect(find.text('Prices updated'), findsOneWidget);
  });

  testWidgets('Kinan catalogue price must stay above the Kinan price; title edits stay on the website', (tester) async {
    final full = {
      ...product(),
      'source': 'kinan',
      'supplier_hidden': true,
      'skus': [
        {'mp_sku_id': 'k1', 'price': 20, 'kinan_price': 15.25},
      ],
    };
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/config/public') => json(200, {'currency': 'usd', 'cny_rate': 7.2}),
          ('GET', '/api/seller/products/p1') => json(200, full),
          ('PATCH', '/api/seller/products/p1') => json(200, full),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.p1.edit')));
    await tester.pumpAndSettle();
    expect(find.text(r'Kinan price: $15.25'), findsOneWidget);
    expect(find.byKey(const Key('prices.applyMarkup')), findsNothing, reason: 'no supplier cost to mark up');
    expect(find.byKey(const Key('prices.refresh')), findsNothing);
    expect(find.byKey(const Key('prices.web')), findsNothing, reason: 'Kinan catalogue details are Kinan’s');
    await tester.enterText(find.byKey(const Key('prices.price.0')), '15.25');
    await tapClear(tester, find.byKey(const Key('prices.save')));
    await tester.pumpAndSettle();
    expect(find.text(r'The price must be higher than the Kinan price ($15.25)'), findsOneWidget);
    expect(app.adapter.calls.where((c) => c.method == 'PATCH'), isEmpty);
    await tester.enterText(find.byKey(const Key('prices.price.0')), '18');
    await tapClear(tester, find.byKey(const Key('prices.save')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.calls.singleWhere((c) => c.method == 'PATCH').data), {
      'prices': {'k1': 18},
    });
  });

  testWidgets('Kinan catalogue: search, add with own prices above the Kinan price, then it shows as in the shop', (tester) async {
    var added = false;
    Map<String, dynamic> item(String id, {bool inShop = false}) => {
      'id': id,
      'title': 'Lamp $id',
      'image': null,
      'kinan_price': 12.4,
      'suggested_price': 17.36,
      'options': 2,
      'delivery_days': 9,
      'added': inShop,
    };
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/config/public') => json(200, {'currency': 'usd'}),
          ('GET', '/api/seller/kinan-catalog') => json(200, {
            'pct': 10,
            'total': 2,
            'page': 1,
            'pages': 1,
            'departments': [
              {'id': 'home', 'name': 'Home'},
            ],
            'items': [item('k1', inShop: added), item('k2', inShop: true)],
          }),
          ('GET', '/api/seller/kinan-catalog/k1') => json(200, {
            'id': 'k1',
            'title': 'Lamp k1',
            'images': <String>[],
            'currency': 'usd',
            'delivery_days': 9,
            'competing_offers': [
              {'shop_name': 'Bright Shop', 'price': 19, 'currency': 'usd'},
            ],
            'options': [
              {'mp_sku_id': 'a', 'props': 'Standard', 'stock': 5, 'kinan_price': 12.4, 'suggested_price': 17.36},
              {'mp_sku_id': 'b', 'props': 'Large', 'stock': 5, 'kinan_price': 15, 'suggested_price': 21},
            ],
          }),
          ('POST', '/api/seller/kinan-catalog/k1') => () {
            added = true;
            return json(200, {'id': 'l9'});
          }(),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('products.catalog')));
    await tester.pumpAndSettle();
    await checkNarrow(tester);
    expect(find.textContaining('2 products ready to sell'), findsOneWidget);
    expect(find.text(r'Kinan price $12.40 (from) · delivery 9 days'), findsNWidgets(2));
    expect(find.byKey(const Key('catalog.k2.add')), findsNothing, reason: 'already in the shop');

    await tester.enterText(find.byKey(const Key('catalog.search')), ' lamp ');
    await tester.tap(find.byKey(const Key('catalog.go')));
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/seller/kinan-catalog').last.query, {'q': 'lamp', 'dept': '', 'page': '1'});

    await tester.tap(find.byKey(const Key('catalog.k1.add')));
    await tester.pumpAndSettle();
    await checkNarrow(tester);
    expect(find.text('Other stores selling this product'), findsOneWidget);
    expect(find.text(r'• Bright Shop · $19.00'), findsOneWidget);
    expect(tester.widget<Text>(find.byKey(const Key('catalogAdd.profit.0'))).data, r'$4.96');
    await tester.enterText(find.byKey(const Key('catalogAdd.price.1')), '15');
    await tester.pump();
    expect(tester.widget<Text>(find.byKey(const Key('catalogAdd.profit.1'))).data, r'$0.00');
    await tapClear(tester, find.byKey(const Key('catalogAdd.go')));
    await tester.pumpAndSettle();
    expect(find.text(r'The price must be higher than the Kinan price ($15.00)'), findsOneWidget);
    expect(app.adapter.calls.where((c) => c.method == 'POST' && c.path.contains('kinan-catalog')), isEmpty);

    await tester.enterText(find.byKey(const Key('catalogAdd.price.1')), '22.5');
    await tapClear(tester, find.byKey(const Key('catalogAdd.go')));
    await tester.pumpAndSettle();
    expect(body(app.adapter.to('/api/seller/kinan-catalog/k1').singleWhere((c) => c.method == 'POST').data), {
      'prices': {'a': 17.36, 'b': 22.5},
    });
    expect(find.text('Added to your shop — it is live'), findsOneWidget);
    expect(find.byKey(const Key('catalog.k1.add')), findsNothing, reason: 'the list is reloaded');
  });

  testWidgets('manual product: checked like the website, then sent for review with every field', (tester) async {
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/config/public') => json(200, {
            'currency': 'usd',
            'aliexpress': {'import': false, 'delivery_days': '8–12'},
            'categories': [
              {'id': 'home', 'en': 'Home', 'ar': 'المنزل'},
              {'id': 'other', 'en': 'Other', 'ar': 'أخرى'},
            ],
          }),
          ('POST', '/api/seller/products/manual') => json(200, {'id': 'm1', 'status': 'pending_review'}),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('products.manual')));
    await tester.pumpAndSettle();

    await checkNarrow(tester);
    Future<void> submit() async {
      await tapIn<ManualProductScreen>(tester, find.byKey(const Key('manual.submit')));
      await tester.pumpAndSettle();
    }

    await tester.enterText(find.byKey(const Key('manual.title')), 'Desk lamp');
    await submit();
    expect(find.text('Add at least one photo'), findsOneWidget);

    await reveal<ManualProductScreen>(tester, find.byKey(const Key('manual.photoLink')), up: true);
    await tester.enterText(find.byKey(const Key('manual.photoLink')), 'http://example.com/a.jpg');
    await tapClear(tester, find.byKey(const Key('manual.addPhoto')));
    await tester.pumpAndSettle();
    expect(find.text('Photo links must start with https://'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('manual.photoLink')), 'https://img.example.com/lamp.jpg');
    await tapClear(tester, find.byKey(const Key('manual.addPhoto')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('manual.photo.0.remove')), findsOneWidget);

    await submit();
    expect(find.text('Choose a category'), findsOneWidget);
    await tapIn<ManualProductScreen>(tester, find.byKey(const Key('manual.category')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Home').last);
    await tester.pumpAndSettle();

    await submit();
    expect(find.text('Enter a price for option 1'), findsOneWidget);
    await reveal<ManualProductScreen>(tester, find.byKey(const Key('manual.option.0.price')), up: true);
    await tester.enterText(find.byKey(const Key('manual.option.0.price')), '24.9');
    await tapIn<ManualProductScreen>(tester, find.byKey(const Key('manual.addOption')));
    await tester.pumpAndSettle();
    await reveal<ManualProductScreen>(tester, find.byKey(const Key('manual.option.1.price')), up: true);
    expect(tester.widget<TextField>(find.byKey(const Key('manual.option.1.price'))).controller!.text, '24.90');
    await submit();
    expect(find.text('Give every option a name (e.g. size or colour)'), findsOneWidget);
    Future<void> type(String key, String text, {bool up = false}) async {
      await reveal<ManualProductScreen>(tester, find.byKey(Key(key)), up: up);
      await tester.enterText(find.byKey(Key(key)), text);
    }

    await type('manual.option.1.name', 'White', up: true);
    await type('manual.option.1.stock', '5', up: true);
    await type('manual.option.0.name', 'Black', up: true);
    await type('manual.option.0.cost', '60', up: true);
    await type('manual.link', 'https://item.taobao.com/item.htm?id=1', up: true);
    await type('manual.weight', '0,6');
    await type('manual.description', 'Warm light. ');
    await type('manual.keywords', 'lamp, desk');
    await submit();

    expect(body(app.adapter.to('/api/seller/products/manual').single.data), {
      'category': 'home',
      'source': 'taobao',
      'source_link': 'https://item.taobao.com/item.htm?id=1',
      'title': 'Desk lamp',
      'description': 'Warm light.',
      'title_ar': '',
      'description_ar': '',
      'keywords': 'lamp, desk',
      'weight_kg': '0.6',
      'images': ['https://img.example.com/lamp.jpg'],
      'variants': [
        {'name': 'Black', 'price': 24.9, 'stock': 99, 'cost_cny': 60},
        {'name': 'White', 'price': 24.9, 'stock': 5, 'cost_cny': null},
      ],
    });
    expect(find.text('Sent to Kinan for review'), findsOneWidget);
    expect(find.byType(ManualProductScreen), findsNothing);
  });

  testWidgets('manual product: an AliExpress product is edited in the app and keeps its uploaded photo', (tester) async {
    const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    final full = {
      ...product(),
      'source': 'aliexpress',
      'source_link': 'https://www.aliexpress.com/item/1.html',
      'category': 'home',
      'weight_kg': 1.2,
      'keywords': ['lamp'],
      'own_images': [photo],
      'images': ['https://ae.example.com/1.jpg'],
      'ar_manual': true,
      'title_ar': 'مصباح',
      'skus': [
        {'mp_sku_id': 'M1', 'props': '{"Option":"Sand"}', 'price': 30, 'stock': 7, 'cost_sale': 11.5},
      ],
    };
    final app = SellerTestApp(
      backend(
        extra: (o) => switch ((o.method, o.uri.path)) {
          ('GET', '/api/config/public') => json(200, {
            'currency': 'usd',
            'cny_rate': 7.2,
            'categories': [
              {'id': 'home', 'en': 'Home', 'ar': 'المنزل'},
            ],
          }),
          ('GET', '/api/seller/products/p1') => json(200, full),
          ('PUT', '/api/seller/products/p1/manual') => json(200, {'id': 'p1', 'status': 'active'}),
          _ => null,
        },
      ),
      session: const AuthTokens(accessToken: 'tok-1'),
    );
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('tab.products')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('product.p1.edit')));
    await tester.pumpAndSettle();
    expect(find.text('Edit title, description and photos'), findsOneWidget);
    await tapClear(tester, find.byKey(const Key('prices.web')));
    await tester.pumpAndSettle();
    expect(app.opened, isEmpty, reason: 'edited in the app, not on the website');
    expect(find.byType(ManualProductScreen), findsOneWidget);
    expect(find.text('AliExpress link'), findsOneWidget);
    expect(find.byType(Image), findsWidgets);
    await reveal<ManualProductScreen>(tester, find.byKey(const Key('manual.option.0.price')));
    expect(tester.widget<TextField>(find.byKey(const Key('manual.option.0.name'))).controller!.text, 'Sand');
    await tester.enterText(find.byKey(const Key('manual.option.0.price')), '32');
    await tapIn<ManualProductScreen>(tester, find.byKey(const Key('manual.submit')));
    await tester.pumpAndSettle();
    final sent = body(app.adapter.to('/api/seller/products/p1/manual').single.data);
    expect(sent['source'], 'aliexpress');
    expect(sent['images'], [photo, 'https://ae.example.com/1.jpg']);
    expect(sent['title_ar'], 'مصباح');
    expect(sent['weight_kg'], '1.2');
    expect(sent['variants'], [
      {'name': '{"Option":"Sand"}', 'price': 32, 'stock': 7, 'cost_cny': 11.5},
    ]);
    expect(find.text('Saved'), findsOneWidget);
  });

  // The 3D design on every main screen: at most one object at a time, nothing cut off.
  for (final (dark, language, size, text) in const [
    (false, 'en', Size(400, 900), 1.0),
    (true, 'ar', Size(400, 900), 1.0),
    (true, 'en', Size(320, 640), 2.0),
    (false, 'ar', Size(320, 640), 2.0),
  ]) {
    testWidgets('3D screens $language ${dark ? 'dark' : 'light'} ${size.width.toInt()} text $text', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = text;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final app = SellerTestApp(
        backend(),
        language: language,
        session: const AuthTokens(accessToken: 'tok-1'),
      );
      addTearDown(app.dispose);
      if (dark) app.container.read(themeModeProvider.notifier).set(ThemeMode.dark);
      await app.pump(tester);
      await tester.binding.setSurfaceSize(size);
      await tester.pumpAndSettle();
      for (final tab in ['earnings', 'dashboard']) {
        await tester.tap(find.byKey(Key('tab.$tab')));
        await tester.pumpAndSettle();
        expect(find.byType(KBand), findsOneWidget);
        expect(find.byType(KObject), text > 1.5 ? findsNothing : findsOneWidget);
        expect(tester.takeException(), isNull);
      }
    });
  }
}
