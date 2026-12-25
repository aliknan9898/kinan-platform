// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_reels/features/access/presentation/sign_in_screen.dart';
import 'package:kinan_reels/features/feed/presentation/feed_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/reels_test_app.dart';

Future<void> openSignIn(WidgetTester t) async {
  await tapKey(t, 'top.settings');
  await t.ensureVisible(find.byKey(const Key('settings.signin')));
  await tapKey(t, 'settings.signin');
  expect(find.byType(SignInScreen), findsOneWidget);
}

Future<void> signIn(WidgetTester t, String password) async {
  await t.enterText(find.byKey(const Key('signin.email')), ' lina@example.test ');
  await t.enterText(find.byKey(const Key('signin.password')), password);
  await t.ensureVisible(find.byKey(const Key('signin.submit')));
  await tapKey(t, 'signin.submit');
}

void main() {
  testWidgets('a guest watches without signing in, then signs in: taste and cart join the account once', (t) async {
    final server = ReelsServer()
      ..cart = [
        {'listing_id': 'p1', 'mp_sku_id': 'sku_p1', 'qty': 2, 'title': 'Product p1'},
      ];
    final app = ReelsTestApp(server.call, signedIn: false);
    await app.pump(t);
    expect(find.byKey(const Key('reel.stage.p1')), findsOneWidget);
    expect(app.adapter.to('/api/me'), isEmpty);
    await tapKey(t, 'reel.like.p1');
    await tapKey(t, 'reel.add.p1');
    await openSignIn(t);
    await signIn(t, 'right');
    expect(find.byType(SignInScreen), findsNothing);
    expect((app.adapter.to('/api/auth/login').single.data! as Map), {'email': 'lina@example.test', 'password': 'right', 'app': 'shop'});
    expect((await app.tokens.read())!.accessToken, 'tok');
    final joined = (app.adapter.to('/api/reels/sync').single.data! as Map)['signals'] as Map;
    expect(joined['liked'], ['p1']);
    expect((server.cart.single! as Map)['qty'], 3);
    expect(app.preferences.values.keys, isNot(anyOf(contains('kinan_cart'), contains('kinan_reels_sig'))));
  });

  testWidgets('a wrong password says so in Arabic, right to left', (t) async {
    final app = ReelsTestApp(ReelsServer().call, signedIn: false, language: 'ar');
    await app.pump(t);
    await openSignIn(t);
    await signIn(t, 'wrong');
    expect(find.text('البريد الإلكتروني أو كلمة المرور غير صحيحة'), findsOneWidget);
    expect(Directionality.of(t.element(find.byType(SignInScreen))), TextDirection.rtl);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('a seller account is refused and signed out on the server too', (t) async {
    final app = ReelsTestApp((ReelsServer()..user = {...customer, 'role': 'seller'}).call, signedIn: false);
    await app.pump(t);
    await openSignIn(t);
    await signIn(t, 'right');
    expect(find.text('This is a seller or staff account. Sign in with your customer account.'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
  });

  for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
    testWidgets('Google opens the browser and the link back signs in (${platform.name})', (t) async {
      debugDefaultTargetPlatformOverride = platform;
      // iOS offers Google only next to Apple
      final app = ReelsTestApp(ReelsServer().call, signedIn: false, apple: FakeAppleSignIn(() async => null));
      await app.pump(t);
      await openSignIn(t);
      await t.ensureVisible(find.byKey(const Key('signin.google')));
      await tapKey(t, 'signin.google');
      final start = app.external.single;
      expect(start.path, '/auth/google');
      expect(start.queryParameters['app'], 'reels_app');
      app.links.add(Uri.parse('kinanreels://signin?code=${'c' * 43}'));
      await settle(t);
      expect(find.byType(SignInScreen), findsNothing);
      expect((app.adapter.to('/api/auth/google/handoff').single.data! as Map).values, contains('c' * 43));
      debugDefaultTargetPlatformOverride = null;
    });
  }

  group('Continue with Apple', () {
    Finder apple() => find.byKey(const Key('signin.apple'));
    ReelsTestApp appWith(ReelsServer server, Future<AppleCredential?> Function() sheet, {String language = 'en'}) =>
        ReelsTestApp(server.call, signedIn: false, language: language, apple: FakeAppleSignIn(sheet));
    Future<AppleCredential?> lina() async =>
        const AppleCredential(identityToken: 'a.b.c', rawNonce: 'raw', authorizationCode: 'code', name: 'Lina');

    testWidgets('signs in on iOS, above Google', (t) async {
      final app = appWith(ReelsServer(), lina);
      await app.pump(t);
      await openSignIn(t);
      await t.ensureVisible(apple());
      expect(t.getTopLeft(apple()).dy, lessThan(t.getTopLeft(find.byKey(const Key('signin.google'))).dy));
      expect(t.getSize(apple()), t.getSize(find.byKey(const Key('signin.google'))));
      await tapKey(t, 'signin.apple');
      expect(find.byType(SignInScreen), findsNothing);
      final sent = app.adapter.to('/api/auth/apple').single;
      expect(sent.data, {'identity_token': 'a.b.c', 'nonce': 'raw', 'authorization_code': 'code', 'name': 'Lina', 'lang': 'en'});
      expect(sent.headers.containsKey('Authorization'), isFalse);
      expect((await app.tokens.read())!.accessToken, 'tok');
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

    testWidgets('closing the sheet changes nothing; a refusal is shown in Arabic', (t) async {
      final server = ReelsServer()..appleAnswer = json(409, {'error': 'This email signs in with Google — tap “Continue with Google”'});
      AppleCredential? answer;
      final app = appWith(server, () async => answer, language: 'ar');
      await app.pump(t);
      await openSignIn(t);
      await t.ensureVisible(apple());
      await tapKey(t, 'signin.apple');
      expect(app.adapter.to('/api/auth/apple'), isEmpty);
      expect(find.byKey(const Key('signin.appleError')), findsNothing);
      answer = await lina();
      await tapKey(t, 'signin.apple');
      expect(find.text('هذا البريد يدخل عبر Google — اضغط «المتابعة باستخدام Google»'), findsOneWidget);
      expect(await app.tokens.read(), isNull);
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

    testWidgets('not offered while the server does not accept this app', (t) async {
      final app = appWith(ReelsServer()..appleApps = ['shop.kinan.app'], lina);
      await app.pump(t);
      await openSignIn(t);
      expect(apple(), findsNothing);
      expect(find.byKey(const Key('signin.google')), findsNothing, reason: 'App Store 4.8');
      expect(find.byKey(const Key('signin.facebook')), findsNothing);
      expect(find.byKey(const Key('signin.submit')), findsOneWidget);
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

    testWidgets('not offered on Android', (t) async {
      final app = appWith(ReelsServer(), lina);
      await app.pump(t);
      await openSignIn(t);
      expect(apple(), findsNothing);
    }, variant: TargetPlatformVariant.only(TargetPlatform.android));
  });

  testWidgets('signing out erases what the phone kept and goes on as a guest', (t) async {
    final app = ReelsTestApp(ReelsServer().call);
    await app.pump(t);
    expect(app.preferences.values, contains('kinan_reels_seen'));
    await tapKey(t, 'top.settings');
    expect(find.text('Signed in as Lina Buyer'), findsOneWidget);
    await t.ensureVisible(find.byKey(const Key('settings.signout')));
    await tapKey(t, 'settings.signout');
    expect(await app.tokens.read(), isNull);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
    expect(find.byType(FeedScreen), findsOneWidget);
    final asGuest = app.adapter.to('/api/reels/feed').where((c) => c.query.containsKey('sig'));
    expect(asGuest.first.query['seen'], isEmpty);
  });

  testWidgets('an expired session goes on as a guest', (t) async {
    final server = ReelsServer();
    final app = ReelsTestApp((o, n) => o.uri.path == '/api/me' ? json(401, {'error': 'Session expired'}) : server.call(o, n));
    await app.pump(t);
    expect(find.byKey(const Key('reel.stage.p1')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });
}
