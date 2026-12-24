// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_ship/features/access/data/google_sign_in_links.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

/// Guests get 404 from /api/ship/config, a signed-in session gets in.
ShipTestApp _app({Map<String, dynamic>? user, String language = 'en'}) => ShipTestApp(
  backend(
    extra: (o) => switch (o.uri.path) {
      '/api/ship/config' when !o.headers.containsKey('Authorization') => json(404, {'error': 'Not found'}),
      '/api/auth/google/handoff' => json(200, {'token': 'tok-g', 'user': user ?? staffUser()}),
      _ => null,
    },
  ),
  language: language,
);

Future<void> _openSignIn(WidgetTester tester, ShipTestApp app) async {
  await app.pump(tester);
  await tester.tap(find.byKey(const Key('soon.signin')));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('Continue with Google: browser with a PKCE challenge, link back, signed in with the matching verifier', (tester) async {
    final app = _app();
    addTearDown(app.dispose);
    await _openSignIn(tester, app);
    await tester.tap(find.byKey(const Key('signin.google')));
    await tester.pumpAndSettle();

    final url = app.external.single;
    expect('${url.origin}${url.path}', 'https://kinan.shop/auth/google');
    expect(url.queryParameters['app'], 'ship');
    final challenge = url.queryParameters['challenge']!;
    expect(challenge, hasLength(43));
    expect(find.byKey(const Key('signin.googleWaiting')), findsOneWidget);

    app.links.push('kinanship://signin?code=one-time-code');
    await tester.pumpAndSettle();

    final sent = app.adapter.to('/api/auth/google/handoff').single;
    expect((sent.data as Map)['code'], 'one-time-code');
    expect(PkceStore.challengeFor((sent.data as Map)['verifier'] as String), challenge);
    expect(sent.headers.containsKey('Authorization'), isFalse);
    expect((await app.tokens.read())!.accessToken, 'tok-g');
    expect(find.byKey(const Key('ship.home')), findsOneWidget, reason: 'sign-in screen closed, Kinan Ship open');

    // The verifier is used once
    expect(await const FlutterSecureStorage().read(key: PkceStore.key), isNull);
  }, variant: const TargetPlatformVariant({TargetPlatform.android, TargetPlatform.iOS}));

  testWidgets('a server error in the link is shown in Arabic', (tester) async {
    final app = _app(language: 'ar');
    addTearDown(app.dispose);
    await _openSignIn(tester, app);
    await tester.tap(find.byKey(const Key('signin.google')));
    await tester.pumpAndSettle();
    app.links.push('kinanship://signin?login_error=${Uri.encodeComponent('Sign-in link expired. Please try again.')}');
    await tester.pumpAndSettle();
    expect(find.text('انتهت صلاحية رابط الدخول. حاول مرة أخرى.'), findsOneWidget);
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
  });

  testWidgets('a link the app did not start is refused without asking the server', (tester) async {
    final app = _app();
    addTearDown(app.dispose);
    await _openSignIn(tester, app);
    app.links.push('kinanship://signin?code=planted');
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
    expect(find.byKey(const Key('signin.googleError')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('the password error for Google-only accounts reads in Arabic', (tester) async {
    final app = ShipTestApp(
      backend(
        open: false,
        extra: (o) =>
            o.uri.path == '/api/auth/login' ? json(401, {'error': 'This account uses Google sign-in — tap “Continue with Google”'}) : null,
      ),
      language: 'ar',
    );
    addTearDown(app.dispose);
    await _openSignIn(tester, app);
    await tester.enterText(find.byKey(const Key('signin.email')), 'owner@example.test');
    await tester.enterText(find.byKey(const Key('signin.password')), 'x');
    await tester.tap(find.byKey(const Key('signin.submit')));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحساب يدخل عبر Google — اضغط «المتابعة باستخدام Google»'), findsOneWidget);
  });

  test('PKCE verifier: S256 challenge, expires after 10 minutes, taken once', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    FlutterSecureStorage.setMockInitialValues({});
    final store = PkceStore();
    final t0 = DateTime(2026, 12, 16, 12);
    await store.start(now: t0);
    expect(await store.take(now: t0.add(const Duration(minutes: 11))), isNull);
    final challenge = await store.start(now: t0);
    final v = await store.take(now: t0.add(const Duration(minutes: 5)));
    expect(PkceStore.challengeFor(v!), challenge);
    expect(await store.take(now: t0), isNull);
    // Same value as Node's crypto (src/googleAuth.js)
    expect(PkceStore.challengeFor('dBjftJeZ4CVP-mJ0kQqiOs0z9bPVv9U98sq6aBWUGqA'), 'oyI4uN2EDDPbILhXlTFac44mVkX3CuOI6I9Ml7mcf8w');
  });
}
