// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/account_compliance/presentation/account_screen.dart';
import 'package:kinan_shop/features/account_compliance/presentation/delete_account_screen.dart';
import 'package:kinan_shop/features/catalog/presentation/home_screen.dart';
import 'package:kinan_shop/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'A', role: 'buyer');

  Future<TestApp> pump(
    WidgetTester tester,
    Map<String, Object?> check, {
    Locale locale = const Locale('en'),
    int deleteStatus = 200,
    Map<String, Object?> config = const {},
    String browserUser = 'u1',
  }) async {
    final app = TestApp((o, _) {
      final route = '${o.method} ${o.uri.path}';
      if (route == 'GET /api/config/public') return json(200, config);
      if (route == 'POST /api/auth/google/handoff') {
        return json(200, {
          'token': 'tok-new',
          'user': {'id': browserUser, 'email': 'a@example.test', 'name': 'A', 'role': 'buyer'},
        });
      }
      if (route == 'GET /api/buyer/account/delete') return json(200, check);
      if (route == 'POST /api/buyer/account/delete') {
        return deleteStatus == 200
            ? json(200, {'deleted': true})
            : json(deleteStatus, {'error': 'Your password is not correct', 'code': 'bad_password'});
      }
      return json(200, {'items': <Object>[]});
    }, session: const AuthTokens(accessToken: 'tok'));
    addTearDown(app.dispose);
    // A tall phone: the whole (lazy) list is built, so every control can be found.
    tester.view
      ..physicalSize = const Size(1080, 4000)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await app.container.read(sessionProvider.notifier).signedIn(me);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: app.container,
        child: MaterialApp(
          locale: locale,
          localizationsDelegates: const [...AppLocalizations.localizationsDelegates, AccountLocalizations.delegate],
          supportedLocales: AppLocalizations.supportedLocales,
          home: const HomeScreen(),
          routes: {
            AccountScreen.routeName: (_) => const AccountScreen(),
            DeleteAccountScreen.routeName: (_) => const DeleteAccountScreen(),
          },
        ),
      ),
    );
    tester.state<NavigatorState>(find.byType(Navigator)).pushNamed(AccountScreen.routeName);
    await tester.pumpAndSettle();
    // Account → Profile and security → Delete my account, as on the website.
    await tester.tap(find.descendant(of: find.byKey(const Key('account.profile')), matching: find.byType(ListTile)).first);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const Key('account.delete')));
    await tester.tap(find.byKey(const Key('account.delete')));
    await tester.pumpAndSettle();
    return app;
  }

  const ok = {'open_orders': <Object>[], 'open_returns': 0, 'wallet_balance': 0, 'needs_password': true, 'can_delete': true};

  testWidgets('explains what is deleted and what UK law keeps; password + confirmation delete and return to guest home', (tester) async {
    final app = await pump(tester, ok);
    expect(find.text('Deleted straight away'), findsOneWidget);
    expect(find.text('Kept because UK law requires it'), findsOneWidget);
    expect(find.textContaining('HMRC'), findsOneWidget);

    final submit = find.byKey(const Key('delete.submit.password'));
    expect(tester.widget<FilledButton>(find.descendant(of: submit, matching: find.byType(FilledButton))).onPressed, isNull);
    await tester.enterText(find.byKey(const Key('delete.password')), 'pw-123456');
    await tester.tap(find.byKey(const Key('delete.understand')));
    await tester.pump();
    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();

    expect(find.byType(DeleteAccountScreen), findsNothing);
    expect(find.byType(HomeScreen), findsOneWidget, reason: 'back on the shop as a guest');
    expect(find.byType(AccountScreen), findsNothing);
    expect(find.text('Your account has been deleted.'), findsOneWidget);
    expect(app.container.read(sessionProvider), const GuestState());
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('wrong password: error shown, still on the screen, still signed in', (tester) async {
    final app = await pump(tester, ok, deleteStatus: 401);
    await tester.enterText(find.byKey(const Key('delete.password')), 'nope');
    await tester.tap(find.byKey(const Key('delete.understand')));
    await tester.pump();
    final submit = find.byKey(const Key('delete.submit.password'));
    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('delete.error')), findsOneWidget);
    expect(find.byType(DeleteAccountScreen), findsOneWidget);
    expect(app.container.read(sessionProvider), const AuthenticatedState(me));
  });

  testWidgets('open orders block deletion (button stays disabled)', (tester) async {
    await pump(tester, {
      ...ok,
      'open_orders': ['o1', 'o2'],
      'can_delete': false,
    });
    expect(find.byKey(const Key('delete.blocked.orders')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('delete.password')), 'pw-123456');
    await tester.pump();
    final submit = find.byKey(const Key('delete.submit.password'));
    expect(tester.widget<FilledButton>(find.descendant(of: submit, matching: find.byType(FilledButton))).onPressed, isNull);
  });

  testWidgets('accounts without a password confirm with Apple / Google; Arabic is right-to-left', (tester) async {
    await pump(tester, {...ok, 'needs_password': false}, locale: const Locale('ar'));
    expect(find.byKey(const Key('delete.password')), findsNothing);
    expect(find.byKey(const Key('delete.submit.apple')), findsOneWidget);
    expect(find.byKey(const Key('delete.submit.google')), findsOneWidget);
    expect(find.text('حذف حسابك'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byType(ListView))), TextDirection.rtl);
  });

  const offered = {
    'google_native': false,
    'app_signin': {
      'google': ['shop_app'],
      'facebook': ['shop_app'],
      'apple': ['shop_app'],
    },
  };
  Iterable<Object?> deletions(TestApp app) =>
      app.adapter.to('/api/buyer/account/delete').where((c) => c.method == 'POST').map((c) => c.data);

  for (final (key, page) in [('delete.submit.google', '/auth/google'), ('signin.facebook', '/auth/facebook')]) {
    testWidgets('confirming in the browser ($page) deletes on the way back, and only the same account', (tester) async {
      for (final same in [false, true]) {
        final app = await pump(tester, {...ok, 'needs_password': false}, config: offered, browserUser: same ? 'u1' : 'u2');
        await tester.tap(find.byKey(const Key('delete.understand')));
        await tester.pump();
        await tester.ensureVisible(find.byKey(Key(key)));
        await tester.tap(find.byKey(Key(key)));
        await tester.pumpAndSettle();
        expect(app.external.single.path, page);
        expect(find.byKey(const Key('delete.waiting')), findsOneWidget);
        expect(deletions(app), isEmpty);
        (app.links as FakeLinks).controller.add(Uri.parse('kinanshop://signin?code=c1'));
        await tester.pumpAndSettle();
        if (same) {
          expect(deletions(app), hasLength(1));
          expect(app.container.read(sessionProvider), const GuestState());
        } else {
          expect(deletions(app), isEmpty);
          expect(find.byKey(const Key('delete.error')), findsOneWidget);
          expect((await app.tokens.read())!.accessToken, 'tok', reason: 'the session of this account stays');
          expect(app.adapter.to('/api/auth/logout'), hasLength(1), reason: 'the stray session is closed');
        }
        await tester.pumpWidget(const SizedBox());
      }
    });
  }
}
