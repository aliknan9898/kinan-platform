// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/account_compliance/presentation/saved_screen.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// Account page (signed in): profile, password, address book, saved items. Fake HTTP only.
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'Ali', role: 'buyer');
  Object fixture(String name) => jsonDecode(File('test/fixtures/qa/$name.json').readAsStringSync()) as Object;

  Future<TestApp> open(
    WidgetTester tester, {
    int passwordStatus = 200,
    int kinanIdStatus = 200,
    int offersStatus = 200,
    int saveOffersStatus = 200,
    List<Map<String, Object?>> addresses = const [],
  }) async {
    final app = TestApp(
      (o, _) => switch ('${o.method} ${o.uri.path}') {
        'GET /api/buyer/requests' => json(200, [
          {'id': 'r', 'title': 'Green coat', 'quote': 24, 'currency': 'GBP', 'status': 'quoted'},
        ]),
        'POST /api/buyer/requests' => json(200, {'id': 'created'}),
        'POST /api/buyer/requests/r/accept' => json(200, {'listing_id': 'lst_coat', 'mp_sku_id': 'sku', 'qty': 1, 'title': 'Green coat'}),
        'GET /api/config/public' => json(200, fixture('config_public')),
        'PATCH /api/buyer/profile' => json(200, {'id': 'u1', 'name': (o.data as Map)['name']}),
        'POST /api/buyer/password' =>
          passwordStatus == 200 ? json(200, {'ok': true}) : json(passwordStatus, {'error': 'Your current password is not correct'}),
        'GET /api/buyer/kinan-id' => json(kinanIdStatus, {'kinan_id': 'KN7F3K9QXZ', 'warehouses': <Object>[]}),
        'GET /api/buyer/weekly-offers' => json(offersStatus, {'email': false, 'app': true}),
        'PUT /api/buyer/weekly-offers' =>
          saveOffersStatus == 200
              ? json(200, {'email': false, 'app': (o.data as Map)['app']})
              : json(saveOffersStatus, {'error': 'Choose on or off'}),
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

  testWidgets('the Google picture shows on the profile card and the Account tab, and a rename keeps it', (tester) async {
    const photo = 'https://lh3.googleusercontent.com/a/x=s192-c';
    final app = await open(tester);
    expect(
      find.descendant(of: find.byKey(const Key('account.avatar')), matching: find.text('A')),
      findsOneWidget,
      reason: 'no picture: the first letter',
    );
    final user = SessionUser.fromJson({...me.toJson(), 'avatar': photo});
    expect(SessionUser.fromJson(user.toJson()), user, reason: 'the picture survives the profile cache');
    await app.container.read(sessionProvider.notifier).signedIn(user);
    await tester.pumpAndSettle();
    expect(tester.widgetList<KAvatar>(find.byType(KAvatar)).map((a) => a.url), [photo, photo]);
    await expand(tester, 'account.profile');
    await tester.enterText(find.byKey(const Key('account.nameField')), 'Ali K');
    await tester.tap(find.byKey(const Key('account.saveName')));
    await tester.pumpAndSettle();
    expect(app.container.read(sessionProvider).user!.avatar, photo);
  });

  testWidgets('the green card opens the page: the cart, no logo, search or seller button, the Kinan ID and the country', (tester) async {
    final app = await open(tester);
    app.container.read(deliveryCountryProvider.notifier).set('GB');
    await tester.pumpAndSettle();
    final band = find.byType(KBand);
    expect(tester.getTopLeft(band), Offset.zero, reason: 'nothing above the card');
    expect(tester.getSize(band).width, 540, reason: 'edge to edge');
    for (final key in ['search.field', 'topbar.cart', 'topbar.seller', 'country.chip']) {
      expect(find.byKey(Key(key)).hitTestable(), findsNothing, reason: key);
    }
    expect(find.descendant(of: band, matching: find.byType(KBrand)), findsNothing);
    expect(tester.getSize(band).height, lessThan(220), reason: 'a compact card');
    expect(find.byKey(const Key('tab.account')).hitTestable(), findsOneWidget, reason: 'the tab bar stays');
    expect(find.descendant(of: band, matching: find.text('KN7F3K9QXZ')), findsOneWidget);
    expect(find.descendant(of: band, matching: find.text('United Kingdom')), findsOneWidget);

    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
    await tester.tap(find.byKey(const Key('account.kinanId')));
    await tester.pumpAndSettle();
    expect(copied, 'KN7F3K9QXZ');

    await tester.tap(find.byKey(const Key('account.country')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('country.search')), findsOneWidget);
  });

  group('weekly offers', () {
    final offers = find.byKey(const Key('preferences.weeklyOffers'));
    Future<void> unfold(WidgetTester tester) async {
      await tester.tap(find.widgetWithText(ListTile, 'Preferences').first);
      await tester.pumpAndSettle();
    }

    testWidgets('the customer stops the message in Preferences, and only that choice is sent', (tester) async {
      final app = await open(tester);
      await unfold(tester);
      expect(find.text('Weekly offers'), findsOneWidget);
      expect(tester.widget<Switch>(offers).value, isTrue);
      await tester.tap(offers);
      await tester.pumpAndSettle();
      expect(tester.widget<Switch>(offers).value, isFalse);
      final put = app.adapter.to('/api/buyer/weekly-offers').where((c) => c.method == 'PUT').single;
      expect(put.data, {'app': false}, reason: 'the e-mail choice is not touched');
    });

    testWidgets('a choice the server refused is not shown as saved', (tester) async {
      await open(tester, saveOffersStatus: 400);
      await unfold(tester);
      await tester.tap(offers);
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('Choose on or off'), findsOneWidget);
      expect(tester.widget<Switch>(offers).value, isTrue);
      await tester.pumpAndSettle();
    });

    testWidgets('no switch while the choice is not known; the other preferences stay', (tester) async {
      await open(tester, offersStatus: 404);
      await unfold(tester);
      expect(offers, findsNothing);
      expect(find.byKey(const Key('preferences.push')), findsOneWidget);
    });
  });

  testWidgets('the cart on the green card opens the cart', (tester) async {
    final app = await open(tester);
    await tester.tap(find.byKey(const Key('account.cart')));
    await tester.pumpAndSettle();
    expect(app.container.read(shellTabProvider), ShellTab.cart);
  });

  testWidgets('Request a product opens and closes on the account page', (tester) async {
    final app = await open(tester);
    expect(find.byKey(const Key('req.0')), findsNothing);
    expect(app.adapter.to('/api/buyer/requests'), isEmpty, reason: 'nothing is loaded while it is closed');
    await expand(tester, 'account.request');
    expect(find.byKey(const Key('req.0')), findsOneWidget);
    expect(find.text('Green coat'), findsOneWidget);
    await expand(tester, 'account.request');
    expect(find.byKey(const Key('req.0')).hitTestable(), findsNothing);
  });

  testWidgets('a Kinan ID that cannot be loaded is left out; the account still works', (tester) async {
    await open(tester, kinanIdStatus: 404);
    expect(find.byKey(const Key('account.kinanId')), findsNothing);
    expect(find.byKey(const Key('account.country')), findsOneWidget);
    expect(find.byKey(const Key('account.orders')), findsOneWidget);
  });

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

  testWidgets('3D band: Arabic, dark — name, one object and the gold orders key', (tester) async {
    final app = await open(tester);
    app.container.read(themeModeProvider.notifier).set(ThemeMode.dark);
    app.container.read(appLanguageProvider.notifier).set('ar');
    await tester.pumpAndSettle();
    expect(find.byType(KBand), findsOneWidget);
    expect(find.byType(KObject), findsOneWidget);
    expect(tester.widget<Text>(find.byKey(const Key('account.name'))).data, 'Ali');
    final orders = tester.widget<KButton>(find.byKey(const Key('account.orders')));
    expect(orders.variant, KButtonVariant.gold);
    expect(tester.takeException(), isNull);
  });
}
