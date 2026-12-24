// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/fake_http.dart';
import '../support/ship_test_app.dart';

Finder _key(String k) => find.byKey(Key(k));
Future<void> _tap(WidgetTester t, String key) async {
  await t.ensureVisible(_key(key));
  await t.tap(_key(key));
  await t.pumpAndSettle();
}

/// While Kinan Ship is a preview, only a signed-in session with access gets /api/ship/config.
Future<ShipTestApp> _signInScreen(WidgetTester t, {bool offered = true}) async {
  final app = ShipTestApp(
    backend(
      extra: (o) => switch (o.uri.path) {
        '/api/ship/config' when !o.headers.containsKey('Authorization') => json(404, {'error': 'Not found'}),
        '/api/config/public' => json(200, {
          if (offered)
            'app_signin': {
              for (final p in ['google', 'facebook', 'apple']) p: ['ship'],
            },
          'whatsapp_signin': offered,
        }),
        '/api/auth/phone/start' => json(200, {'sent': true, 'phone': '+356 •••• 56'}),
        '/api/auth/phone/verify' || '/api/auth/google/handoff' => json(200, {'token': 'tok-n', 'user': staffUser()}),
        _ => null,
      },
    ),
  );
  addTearDown(app.dispose);
  await app.pump(t);
  await _tap(t, 'soon.signin');
  return app;
}

final _android = TargetPlatformVariant.only(TargetPlatform.android);

void main() {
  for (final p in ['facebook', 'apple']) {
    testWidgets('$p opens the browser and the link back signs in', (t) async {
      final app = await _signInScreen(t);
      await _tap(t, 'signin.$p');
      expect(app.external.single.path, '/auth/$p');
      expect(app.external.single.queryParameters['app'], 'ship');
      app.links.push('kinanship://signin?code=c1');
      await t.pumpAndSettle();
      expect((await app.tokens.read())!.accessToken, 'tok-n');
      expect(_key('ship.home'), findsOneWidget);
    }, variant: _android);
  }

  testWidgets('WhatsApp signs in and leaves no sign-in screen behind', (t) async {
    final app = await _signInScreen(t);
    await _tap(t, 'signin.whatsapp');
    await t.enterText(_key('whatsapp.phone'), '+35679123456');
    await _tap(t, 'whatsapp.submit');
    await t.enterText(_key('whatsapp.code'), '123456');
    await _tap(t, 'whatsapp.submit');
    expect((app.adapter.to('/api/auth/phone/verify').single.data! as Map)['app'], 'ship');
    expect(_key('ship.home'), findsOneWidget);
    expect(_key('signin.email'), findsNothing);
    expect(t.state<NavigatorState>(find.byType(Navigator)).canPop(), isFalse);
  }, variant: _android);

  testWidgets('nothing that is not set up is shown', (t) async {
    await _signInScreen(t, offered: false);
    for (final k in ['apple', 'facebook', 'whatsapp']) {
      expect(_key('signin.$k'), findsNothing);
    }
  }, variant: _android);
}
