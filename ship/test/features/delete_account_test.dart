// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_account/delete_account_screen.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_ship/features/bookings/domain/booking.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

const _path = '/api/buyer/account/delete';
const _customer = {'id': 'usr_1', 'email': 'lina@example.test', 'name': 'Lina', 'role': 'buyer'};

/// A signed-in customer while Kinan Ship is still closed to them, or a staff account.
Future<ShipTestApp> _account(
  WidgetTester t, {
  Map<String, Object?> user = _customer,
  Map<String, Object?>? appleUser,
  bool password = true,
  String language = 'en',
}) async {
  final app = ShipTestApp(
    backend(
      open: false,
      extra: (o) => switch ((o.method, o.uri.path)) {
        ('GET', '/api/me') => json(200, {'user': user}),
        ('GET', '/api/config/public') => json(200, {
          'apple_apps': ['shop.kinan.ship'],
        }),
        ('POST', '/api/auth/apple') => json(200, {'token': 'tok-a', 'user': appleUser ?? user}),
        ('POST', '/api/auth/google/handoff') => json(200, {'token': 'tok-g', 'user': user}),
        ('GET', _path) => json(200, {
          'open_orders': <String>[],
          'open_returns': 0,
          'wallet_balance': 0,
          'needs_password': password,
          'can_delete': true,
        }),
        ('POST', _path) => json(200, {'deleted': true}),
        _ => null,
      },
    ),
    session: const AuthTokens(accessToken: 'tok'),
    language: language,
    apple: FakeAppleSignIn(() async => const AppleCredential(identityToken: 'a.b.c', rawNonce: 'raw')),
  );
  addTearDown(app.dispose);
  await app.pump(t);
  await t.tap(find.byKey(const Key('soon.account')));
  await t.pumpAndSettle();
  return app;
}

Future<void> _tap(WidgetTester t, String key) async {
  final f = find.byKey(Key(key));
  await t.scrollUntilVisible(f, 200, scrollable: find.byType(Scrollable).last);
  await t.tap(f);
  await t.pumpAndSettle();
}

Iterable<Object?> _deletions(ShipTestApp app) => app.adapter.to(_path).where((c) => c.method == 'POST').map((c) => c.data);

void main() {
  testWidgets('a customer deletes with the password; the phone forgets the session and the bookings', (t) async {
    final app = await _account(t, language: 'ar');
    await app.saved.remember(const SavedBooking('KS-1001', 't'));
    await _tap(t, 'account.delete');
    expect(find.text('حذف حسابك'), findsOneWidget);
    await _tap(t, 'delete.note');
    await _tap(t, 'delete.understand');
    await t.enterText(find.byKey(const Key('delete.password')), 'right');
    await t.pumpAndSettle();
    await _tap(t, 'delete.submit');
    expect(_deletions(app), [
      {'confirm': 'DELETE', 'password': 'right'},
    ]);
    expect(find.text('تم حذف حسابك.'), findsOneWidget);
    expect(find.byKey(const Key('soon.signin')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    expect(app.saved.items, isEmpty);
  });

  testWidgets('without a password: Google in the browser, deleted on the way back', (t) async {
    final app = await _account(t, password: false);
    await _tap(t, 'account.delete');
    await _tap(t, 'delete.understand');
    await _tap(t, 'delete.google');
    expect(_deletions(app), isEmpty);
    app.links.push('kinanship://signin?code=c1');
    await t.pumpAndSettle();
    expect(_deletions(app), hasLength(1));
    expect(find.byType(DeleteAccountScreen), findsNothing);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('without a password: Apple on iOS, and only the same account', (t) async {
    final app = await _account(t, password: false, appleUser: {..._customer, 'id': 'usr_2'});
    await _tap(t, 'account.delete');
    await _tap(t, 'delete.understand');
    await _tap(t, 'signin.apple');
    expect(_deletions(app), isEmpty);
    expect(find.byKey(const Key('delete.error'), skipOffstage: false), findsOneWidget);
    expect((await app.tokens.read())!.accessToken, 'tok');
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('staff accounts are not offered it', (t) async {
    await _account(t, user: staffUser());
    expect(find.byKey(const Key('account.signout')), findsOneWidget);
    expect(find.byKey(const Key('account.delete')), findsNothing);
  });
}
