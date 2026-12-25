// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

/// While Kinan Ship is a preview, only a signed-in session with access gets /api/ship/config.
Future<ShipTestApp> _signInScreen(
  WidgetTester t, {
  List<String> apps = const ['shop.kinan.app', 'shop.kinan.ship'],
  bool refuse = false,
  String language = 'en',
}) async {
  final app = ShipTestApp(
    backend(
      extra: (o) => switch (o.uri.path) {
        '/api/ship/config' when !o.headers.containsKey('Authorization') => json(404, {'error': 'Not found'}),
        '/api/config/public' => json(200, {'apple_apps': apps}),
        '/api/auth/apple' when refuse => json(403, {'error': 'Staff accounts must sign in with email and password'}),
        '/api/auth/apple' => json(200, {'token': 'tok-a', 'user': staffUser()}),
        _ => null,
      },
    ),
    language: language,
    apple: FakeAppleSignIn(
      () async => const AppleCredential(identityToken: 'a.b.c', rawNonce: 'raw', authorizationCode: 'code', name: 'Lina'),
    ),
  );
  addTearDown(app.dispose);
  await app.pump(t);
  await t.tap(find.byKey(const Key('soon.signin')));
  await t.pumpAndSettle();
  return app;
}

final _apple = find.byKey(const Key('signin.apple'));
final _iOS = TargetPlatformVariant.only(TargetPlatform.iOS);

void main() {
  testWidgets('Continue with Apple signs in on iOS, above Google', (t) async {
    final app = await _signInScreen(t);
    expect(t.getTopLeft(_apple).dy, lessThan(t.getTopLeft(find.byKey(const Key('signin.google'))).dy));
    expect(t.getSize(_apple), t.getSize(find.byKey(const Key('signin.google'))));
    await t.tap(_apple);
    await t.pumpAndSettle();
    final sent = app.adapter.to('/api/auth/apple').single;
    expect(sent.data, {'identity_token': 'a.b.c', 'nonce': 'raw', 'authorization_code': 'code', 'name': 'Lina', 'lang': 'en'});
    expect(sent.headers.containsKey('Authorization'), isFalse);
    expect((await app.tokens.read())!.accessToken, 'tok-a');
    expect(find.byKey(const Key('ship.home')), findsOneWidget);
  }, variant: _iOS);

  testWidgets('a refusal is shown in Arabic and nothing is stored', (t) async {
    final app = await _signInScreen(t, refuse: true, language: 'ar');
    await t.tap(_apple);
    await t.pumpAndSettle();
    expect(find.text('حسابات الموظفين تدخل بالبريد الإلكتروني وكلمة المرور'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  }, variant: _iOS);

  testWidgets('not offered while the server does not accept this app', (t) async {
    await _signInScreen(t, apps: const ['shop.kinan.app']);
    expect(_apple, findsNothing);
    expect(find.byKey(const Key('signin.google')), findsNothing, reason: 'App Store 4.8');
    expect(find.byKey(const Key('signin.email')), findsOneWidget);
  }, variant: _iOS);

  testWidgets('not offered on Android while the server has no browser sign-in for it', (t) async {
    await _signInScreen(t);
    expect(_apple, findsNothing);
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));
}
