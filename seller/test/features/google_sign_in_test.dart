// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_seller/features/auth/data/google_sign_in_links.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/fixtures.dart';
import '../support/seller_test_app.dart';

SellerTestApp _app({Map<String, dynamic>? user, String language = 'en'}) => SellerTestApp(
  backend(
    user: user,
    extra: (o) => o.uri.path == '/api/auth/google/handoff' ? json(200, {'token': 'tok-g', 'user': user ?? sellerUser()}) : null,
  ),
  language: language,
);

void main() {
  testWidgets('Continue with Google: browser with a PKCE challenge, link back, signed in with the matching verifier', (tester) async {
    final app = _app();
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('signin.google')));
    await tester.pumpAndSettle();

    final url = app.external.single;
    expect('${url.origin}${url.path}', 'https://kinan.shop/auth/google');
    expect(url.queryParameters['app'], 'seller_app');
    final challenge = url.queryParameters['challenge']!;
    expect(challenge, hasLength(43));
    expect(find.byKey(const Key('signin.googleWaiting')), findsOneWidget);

    app.links.push('kinanseller://signin?code=one-time-code');
    await tester.pumpAndSettle();

    final sent = app.adapter.to('/api/auth/google/handoff').single;
    expect((sent.data as Map)['code'], 'one-time-code');
    expect(PkceStore.challengeFor((sent.data as Map)['verifier'] as String), challenge);
    expect(sent.headers.containsKey('Authorization'), isFalse);
    expect((await app.tokens.read())!.accessToken, 'tok-g');
    expect(find.byKey(const Key('kpi.0')), findsOneWidget, reason: 'signed in: dashboard open');
    // The verifier is used once
    expect(await const FlutterSecureStorage().read(key: PkceStore.key), isNull);
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('no Google on iOS while the app has no Sign in with Apple (App Store 4.8)', (tester) async {
    final app = _app();
    addTearDown(app.dispose);
    await app.pump(tester);
    expect(find.byKey(const Key('signin.google')), findsNothing);
    expect(find.byKey(const Key('signin.email')), findsOneWidget);
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('a customer Google account is refused and its session is not kept', (tester) async {
    final app = _app(user: sellerUser(role: 'customer'));
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('signin.google')));
    await tester.pumpAndSettle();
    app.links.push('kinanseller://signin?code=c');
    await tester.pumpAndSettle();
    expect(find.text('This is not a seller account. Customers shop at the Kinan store.'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });

  testWidgets('the server’s “no seller account” answer reads in Arabic', (tester) async {
    final app = _app(language: 'ar');
    addTearDown(app.dispose);
    await app.pump(tester);
    await tester.tap(find.byKey(const Key('signin.google')));
    await tester.pumpAndSettle();
    app.links.push('kinanseller://signin?login_error=${Uri.encodeComponent('This email has no seller account yet — tap “Open a shop”')}');
    await tester.pumpAndSettle();
    expect(find.text('لا يوجد حساب بائع لحساب Google هذا بعد. افتح متجرًا من الموقع أولًا.'), findsOneWidget);
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
  });

  testWidgets('a link the app did not start, or another app’s link, is refused without asking the server', (tester) async {
    final app = _app();
    addTearDown(app.dispose);
    await app.pump(tester);
    app.links.push('kinanship://signin?code=other-app');
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('signin.googleError')), findsNothing);
    app.links.push('kinanseller://signin?code=planted');
    await tester.pumpAndSettle();
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
    expect(find.byKey(const Key('signin.googleError')), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  });

  test('PKCE verifier: S256 challenge, expires after 10 minutes, taken once', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    FlutterSecureStorage.setMockInitialValues({});
    final store = PkceStore();
    final t0 = DateTime(2026, 12, 17, 12);
    await store.start(now: t0);
    expect(await store.take(now: t0.add(const Duration(minutes: 11))), isNull);
    final challenge = await store.start(now: t0);
    final v = await store.take(now: t0.add(const Duration(minutes: 5)));
    expect(PkceStore.challengeFor(v!), challenge);
    expect(await store.take(now: t0), isNull);
    expect(PkceStore.key, 'kinan_seller_google_pkce');
    // Same value as Node's crypto (src/googleAuth.js)
    expect(PkceStore.challengeFor('dBjftJeZ4CVP-mJ0kQqiOs0z9bPVv9U98sq6aBWUGqA'), 'oyI4uN2EDDPbILhXlTFac44mVkX3CuOI6I9Ml7mcf8w');
  });
}
