// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_account/delete_account_screen.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/reels_test_app.dart';

const _path = '/api/buyer/account/delete';
final _screen = find.byType(DeleteAccountScreen);

Future<void> _open(WidgetTester t, ReelsTestApp app) async {
  await app.pump(t, size: const Size(400, 1400));
  await tapKey(t, 'top.settings');
  await t.ensureVisible(find.byKey(const Key('settings.deleteAccount')));
  await tapKey(t, 'settings.deleteAccount');
  expect(_screen, findsOneWidget);
}

bool _enabled(WidgetTester t, String key) => t.widget<KButton>(find.byKey(Key(key))).onPressed != null;
Iterable<Object?> _deletions(ReelsTestApp app) => app.adapter.to(_path).where((c) => c.method == 'POST').map((c) => c.data);

void main() {
  testWidgets('password: nothing happens before both the tick and the password; then deleted, wiped, guest', (t) async {
    final app = ReelsTestApp(ReelsServer().call);
    await _open(t, app);
    expect(_enabled(t, 'delete.submit'), isFalse);
    await t.enterText(find.byKey(const Key('delete.password')), 'right');
    await settle(t);
    expect(_enabled(t, 'delete.submit'), isFalse);
    await tapKey(t, 'delete.understand');
    await tapKey(t, 'delete.submit');
    expect(_deletions(app), [
      {'confirm': 'DELETE', 'password': 'right'},
    ]);
    expect(_screen, findsNothing);
    expect(find.text('Your account has been deleted.'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    await tapKey(t, 'top.settings');
    expect(find.byKey(const Key('settings.signin')), findsOneWidget);
    expect(find.byKey(const Key('settings.deleteAccount')), findsNothing);
  });

  testWidgets('a wrong password or no answer keeps the session, and says so in Arabic', (t) async {
    final server = ReelsServer()..deleteAnswer = json(401, {'error': 'Your password is not correct', 'code': 'bad_password'});
    final app = ReelsTestApp(server.call, language: 'ar');
    await _open(t, app);
    expect(Directionality.of(t.element(_screen)), TextDirection.rtl);
    await t.enterText(find.byKey(const Key('delete.password')), 'nope');
    await tapKey(t, 'delete.understand');
    await tapKey(t, 'delete.submit');
    expect(find.text('كلمة المرور غير صحيحة.'), findsOneWidget);
    server.deleteAnswer = json(500, {'error': 'x'});
    await tapKey(t, 'delete.submit');
    expect(find.text('تعذّر الوصول إلى Kinan. ربما لم يُحذف حسابك. حاول مجددًا.'), findsOneWidget);
    expect((await app.tokens.read())!.accessToken, 'tok');
  });

  testWidgets('an order on its way blocks it; a refund balance must be given up first', (t) async {
    final server = ReelsServer();
    server.deletion = {
      ...server.deletion,
      'open_orders': ['o1'],
      'can_delete': false,
    };
    final app = ReelsTestApp(server.call);
    await _open(t, app);
    expect(find.byKey(const Key('delete.blocked.orders')), findsOneWidget);
    await t.enterText(find.byKey(const Key('delete.password')), 'right');
    await tapKey(t, 'delete.understand');
    expect(_enabled(t, 'delete.submit'), isFalse);

    server.deletion = {...server.deletion, 'open_orders': <String>[], 'can_delete': true, 'wallet_balance': 12.5};
    await t.pageBack();
    await settle(t);
    await tapKey(t, 'top.settings');
    await tapKey(t, 'settings.deleteAccount');
    expect(find.textContaining('12.50 USD'), findsOneWidget);
    await t.enterText(find.byKey(const Key('delete.password')), 'right');
    await tapKey(t, 'delete.understand');
    expect(_enabled(t, 'delete.submit'), isFalse);
    await tapKey(t, 'delete.forfeit');
    await tapKey(t, 'delete.submit');
    expect(_deletions(app), [
      {'confirm': 'DELETE', 'password': 'right', 'forfeit_wallet': true},
    ]);
  });

  group('an account without a password', () {
    ReelsServer server() {
      final s = ReelsServer();
      return s..deletion = {...s.deletion, 'needs_password': false};
    }

    testWidgets('confirms with Apple on iOS', (t) async {
      AppleCredential? answer;
      final app = ReelsTestApp(server().call, apple: FakeAppleSignIn(() async => answer));
      await _open(t, app);
      expect(_enabled(t, 'signin.apple'), isFalse);
      await tapKey(t, 'delete.understand');
      await tapKey(t, 'signin.apple'); // the sheet is closed
      expect(_deletions(app), isEmpty);
      answer = const AppleCredential(identityToken: 'a.b.c', rawNonce: 'raw');
      await tapKey(t, 'signin.apple');
      expect(app.adapter.to('/api/auth/apple'), hasLength(1));
      expect(_deletions(app), [
        {'confirm': 'DELETE'},
      ]);
      expect(_screen, findsNothing);
      expect(await app.tokens.read(), isNull);
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

    testWidgets('another Apple account is refused: signed out there, nothing deleted, session kept', (t) async {
      final s = server()
        ..appleAnswer = json(200, {
          'token': 'tok-other',
          'user': {...customer, 'id': 'usr_2'},
        });
      final app = ReelsTestApp(
        s.call,
        apple: FakeAppleSignIn(() async => const AppleCredential(identityToken: 'a.b.c', rawNonce: 'raw')),
      );
      await _open(t, app);
      await tapKey(t, 'delete.understand');
      await tapKey(t, 'signin.apple');
      expect(find.textContaining('different account'), findsOneWidget);
      expect(_deletions(app), isEmpty);
      expect(app.adapter.to('/api/auth/logout').single.headers['Authorization'], 'Bearer tok-other');
      expect((await app.tokens.read())!.accessToken, 'tok');
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

    testWidgets('confirms with Google in the browser and is deleted on the way back', (t) async {
      final app = ReelsTestApp(server().call);
      await _open(t, app);
      expect(find.byKey(const Key('signin.apple')), findsNothing);
      await tapKey(t, 'delete.understand');
      await tapKey(t, 'delete.google');
      expect(app.external.single.path, '/auth/google');
      expect(find.byKey(const Key('delete.waiting')), findsOneWidget);
      expect(_deletions(app), isEmpty);
      app.links.add(Uri.parse('kinanreels://signin?code=c1'));
      await settle(t);
      expect(_deletions(app), [
        {'confirm': 'DELETE'},
      ]);
      expect(_screen, findsNothing);
      expect(await app.tokens.read(), isNull);
    });

    testWidgets('closing the Google page deletes nothing', (t) async {
      final app = ReelsTestApp(server().call);
      await _open(t, app);
      await tapKey(t, 'delete.understand');
      await tapKey(t, 'delete.google');
      app.links.add(Uri.parse('kinanreels://signin'));
      await settle(t);
      expect(_deletions(app), isEmpty);
      expect((await app.tokens.read())!.accessToken, 'tok');
    });
  });
}
