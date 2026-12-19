// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/account_compliance/presentation/saved_screen.dart';
import 'package:kinan_shop/features/account_compliance/presentation/widgets/account_hub.dart' show HubStage, hubCounts;

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// Account page (signed in): profile, password, address book, saved items. Fake HTTP only.
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'Ali', role: 'buyer');
  Object fixture(String name) => jsonDecode(File('test/fixtures/qa/$name.json').readAsStringSync()) as Object;

  Future<TestApp> open(
    WidgetTester tester, {
    int passwordStatus = 200,
    List<Map<String, Object?>> addresses = const [],
    List<Object> orders = const [],
  }) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/buyer/orders' => json(200, orders),
        'GET /api/buyer/requests' => json(200, [
          {'id': 'r', 'title': 'Green coat', 'quote': 24, 'currency': 'GBP', 'status': 'quoted'},
        ]),
        'POST /api/buyer/requests' => json(200, {'id': 'created'}),
        'POST /api/buyer/requests/r/accept' => json(200, {'listing_id': 'lst_coat', 'mp_sku_id': 'sku', 'qty': 1, 'title': 'Green coat'}),
        'GET /api/config/public' => json(200, fixture('config_public')),
        'PATCH /api/buyer/profile' => json(200, {'id': 'u1', 'name': (o.data as Map)['name']}),
        'POST /api/buyer/password' =>
          passwordStatus == 200 ? json(200, {'ok': true}) : json(passwordStatus, {'error': 'Your current password is not correct'}),
        'GET /api/buyer/addresses' => json(200, {'addresses': addresses, 'selected': addresses.firstOrNull?['id']}),
        'PUT /api/buyer/addresses' => json(200, {
          'addresses': [
            for (final a in ((o.data as Map)['addresses'] as List)) {...(a as Map), 'id': a['id'] ?? 'adr_new123'},
          ],
          'selected': (o.data as Map)['selected'] ?? 'adr_new123',
        }),
        'GET /api/buyer/wishlist' => json(200, [
          {
            'listing_id': 'lst_qa1',
            'title': 'Linen cushion cover',
            'title_ar': '',
            'image': null,
            'price': 15.99,
            'price_when_saved': 17.99,
            'in_stock': true,
            'currency': 'USD',
          },
        ]),
        _ => json(200, {'items': <Object>[]}),
      },
      session: const AuthTokens(accessToken: 'tok'),
    );
    addTearDown(app.dispose);
    tester.view
      ..physicalSize = const Size(1080, 4400)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await app.container.read(sessionProvider.notifier).signedIn(me);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    app.container.read(shellTabProvider.notifier).show(ShellTab.account);
    await tester.pumpAndSettle();
    return app;
  }

  Future<void> expand(WidgetTester tester, String key) async {
    await tester.tap(find.descendant(of: find.byKey(Key(key)), matching: find.byType(ListTile)).first);
    await tester.pumpAndSettle();
  }

  testWidgets('rename updates the account and the header', (tester) async {
    final app = await open(tester);
    expect(find.byKey(const Key('account.name')), findsOneWidget);
    await expand(tester, 'account.profile');
    await tester.enterText(find.byKey(const Key('account.nameField')), 'Ali K');
    await tester.tap(find.byKey(const Key('account.saveName')));
    await tester.pumpAndSettle();
    expect(app.adapter.calls.where((c) => c.method == 'PATCH' && c.path == '/api/buyer/profile').single.data, {'name': 'Ali K'});
    expect(app.container.read(sessionProvider).user!.name, 'Ali K');
  });

  testWidgets('a wrong current password shows the error and keeps the customer signed in', (tester) async {
    final app = await open(tester, passwordStatus: 401);
    await expand(tester, 'account.profile');
    await tester.tap(find.byKey(const Key('account.password')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('account.currentPassword')), 'wrong-one');
    await tester.enterText(find.byKey(const Key('account.newPassword')), 'a-new-password');
    await tester.tap(find.byKey(const Key('account.changePassword')));
    await tester.pumpAndSettle();
    expect(find.text('Your current password is not correct'), findsOneWidget);
    expect(app.container.read(sessionProvider).isSignedIn, isTrue, reason: 'a 401 on a credential check never ends the session');
    expect(await app.tokens.read(), isNotNull);
  });

  testWidgets('adding an address saves the whole book on the server', (tester) async {
    final app = await open(tester);
    app.container.read(deliveryCountryProvider.notifier).set('GB'); // the form starts from the delivery country
    await expand(tester, 'account.addresses');
    expect(find.text('No address yet.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('account.addAddress')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('address.name')), 'Ali K');
    await tester.enterText(find.byKey(const Key('address.phone')), '+44 7700 900000');
    await tester.enterText(find.byKey(const Key('address.line1')), '1 Test Street');
    await tester.enterText(find.byKey(const Key('address.city')), 'London');
    await tester.tap(find.byKey(const Key('address.save')));
    await tester.pumpAndSettle();
    final put = app.adapter.calls.where((c) => c.method == 'PUT' && c.path == '/api/buyer/addresses').single.data as Map;
    final sent = (put['addresses'] as List).single as Map;
    expect(sent['country_code'], 'GB');
    expect(sent['line1'], '1 Test Street');
    expect(sent.containsKey('id'), isFalse, reason: 'the backend assigns the id of a new address');
  });

  testWidgets('saved items show the price drop and can be removed', (tester) async {
    final app = await open(tester);
    app.container.read(shellTabProvider.notifier).show(ShellTab.account);
    await tester.pumpAndSettle();
    tester.state<NavigatorState>(find.byType(Navigator).first).push(SavedScreen.route());
    await tester.pumpAndSettle();
    expect(find.text('Linen cushion cover'), findsOneWidget);
    expect(find.text('Price dropped from \$17.99'), findsOneWidget);
    await tester.tap(find.byKey(const Key('saved.remove.lst_qa1')));
    await tester.pumpAndSettle();
    expect(app.adapter.calls.any((c) => c.method == 'DELETE' && c.path == '/api/buyer/wishlist/lst_qa1'), isTrue);
  });

  testWidgets('customer creates a request and accepts a quote into the cart', (tester) async {
    final app = await open(tester);
    Future<void> tap(String key) async {
      final f = find.byKey(Key(key));
      await tester.ensureVisible(f);
      await tester.pumpAndSettle();
      await tester.tap(f);
      await tester.pumpAndSettle();
    }

    await tap('account.request');
    expect(find.text('Green coat'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('req.0')), 'https://example.test/coat');
    await tap('req.send');
    expect((app.adapter.to('/api/buyer/requests').singleWhere((c) => c.method == 'POST').data as Map)['qty'], 1);
    await tap('accept.r');
    expect(app.adapter.to('/api/buyer/requests/r/accept'), hasLength(1));
    expect(app.container.read(shellTabProvider), ShellTab.cart);
  });

  Map<String, Object?> ord(String id, String status, String title) => {
    'id': id,
    'status': status,
    'currency': 'usd',
    'total': 10,
    'created_at': DateTime.utc(2026, 12, 1).millisecondsSinceEpoch,
    'lines': [
      {'title': title, 'qty': 1, 'image': null},
    ],
  };

  testWidgets('account hub: profile header, order stage counts, active orders, services — and no wallet or points', (tester) async {
    await open(
      tester,
      orders: [
        ord('ord_000000000001', 'shipped', 'Linen cushion cover'),
        ord('ord_000000000002', 'procuring', 'Tea towel'),
        ord('ord_000000000003', 'pending_payment', 'Mug'),
        ord('ord_000000000004', 'delivered', 'Lamp'),
        ord('ord_000000000005', 'cancelled', 'Rug'),
      ],
    );
    expect(find.byKey(const Key('account.hub')), findsOneWidget);
    expect(find.text('Ali'), findsWidgets);
    expect(find.text('Awaiting payment (1)'), findsOneWidget);
    expect(find.text('Being prepared (1)'), findsOneWidget);
    expect(find.text('On its way (1)'), findsOneWidget);
    expect(find.text('An order is waiting for payment.'), findsOneWidget);
    expect(find.byKey(const Key('account.active.ord_000000000001')), findsOneWidget);
    expect(find.byKey(const Key('account.active.ord_000000000002')), findsOneWidget);
    expect(find.byKey(const Key('account.active.ord_000000000004')), findsNothing, reason: 'delivered is not on its way');
    expect(find.byKey(const Key('account.request')), findsOneWidget);
    for (final banned in ['wallet', 'Wallet', 'points', 'Points', 'balance', 'Balance']) {
      expect(find.textContaining(banned), findsNothing, reason: 'no stored value in the app (App Store 3.1.3)');
    }

    await tester.tap(find.byKey(const Key('account.active.ord_000000000001')));
    await tester.pumpAndSettle();
    expect(find.text('Order \u2066#00000001\u2069 • KINAN Shop'), findsOneWidget);
  });

  testWidgets('account hub without orders: no active section, stages without counts', (tester) async {
    await open(tester);
    expect(find.byKey(const Key('account.active')), findsNothing);
    expect(find.text('On its way'), findsOneWidget);
  });

  test('stage counts group the backend statuses and ignore ended orders', () {
    final c = hubCounts(['paid', 'procuring', 'awaiting_parcels', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'refunded']);
    expect(c[HubStage.preparing], 4);
    expect(c[HubStage.onTheWay], 1);
    expect(c[HubStage.delivered], 1);
    expect(c[HubStage.toPay], 0);
  });
}
