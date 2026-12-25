// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

const _all = {
  'google_native': false,
  'apple_signin': false,
  'app_signin': {
    'google': ['shop_app'],
    'facebook': ['shop_app'],
    'apple': ['shop_app'],
  },
  'whatsapp_signin': true,
};
final _android = TargetPlatformVariant.only(TargetPlatform.android);
Finder _key(String k) => find.byKey(Key(k));

/// The Account tab of a guest.
Future<TestApp> _open(WidgetTester t, Map<String, Object?> config, {String language = 'en', bool wrongCode = false}) async {
  const session = {
    'token': 'tok-new',
    'user': {'id': 'u1', 'email': 'a@example.test', 'name': 'Lina', 'role': 'buyer'},
  };
  final app = TestApp(
    (o, _) => switch ((o.method, o.uri.path)) {
      ('GET', '/api/config/public') => json(200, config),
      ('POST', '/api/auth/google/handoff') => json(200, session),
      ('POST', '/api/auth/phone/start') => json(200, {'sent': true, 'phone': '+356 •••• 56'}),
      ('POST', '/api/auth/phone/verify') => wrongCode ? json(400, {'error': 'That code is not right'}) : json(200, session),
      _ => json(200, {'items': <Object>[]}),
    },
    language: language,
  );
  addTearDown(app.dispose);
  t.view
    ..physicalSize = const Size(800, 3000)
    ..devicePixelRatio = 2;
  addTearDown(t.view.reset);
  app.apple.available = defaultTargetPlatform == TargetPlatform.iOS;
  await t.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
  await t.pumpAndSettle();
  await _tap(t, 'tab.account');
  return app;
}

Future<void> _tap(WidgetTester t, String key) async {
  await t.tap(_key(key));
  await t.pumpAndSettle();
}

void main() {
  testWidgets('Apple and Google are buttons; Facebook and WhatsApp are small icons under them', (t) async {
    await _open(t, _all, language: 'ar');
    expect(t.getSize(_key('signin.apple')), t.getSize(_key('signin.google')));
    for (final icon in ['signin.facebook', 'signin.whatsapp']) {
      expect(t.getSize(_key(icon)), const Size(48, 48));
      expect(t.getTopLeft(_key(icon)).dy, greaterThan(t.getBottomLeft(_key('signin.google')).dy));
      expect(t.getTopLeft(_key(icon)).dy, lessThan(t.getTopLeft(_key('signin.email')).dy));
    }
    expect(find.bySemanticsLabel('المتابعة باستخدام فيسبوك'), findsOneWidget);
    expect(find.bySemanticsLabel('المتابعة باستخدام واتساب'), findsOneWidget);
  }, variant: _android);

  for (final p in ['google', 'facebook', 'apple']) {
    testWidgets('$p opens the browser; the link back signs in with this app\'s verifier', (t) async {
      final app = await _open(t, _all);
      await _tap(t, 'signin.$p');
      final url = app.external.single;
      expect('${url.origin}${url.path}', 'https://kinan.shop/auth/$p');
      expect(url.queryParameters['app'], 'shop_app');
      expect(_key('signin.browserHint'), findsOneWidget);
      (app.links as FakeLinks).controller.add(Uri.parse('kinanshop://signin?code=c1'));
      await t.pumpAndSettle();
      final sent = app.adapter.to('/api/auth/google/handoff').single.data! as Map;
      expect(PkceStore.challengeFor(sent['verifier'] as String), url.queryParameters['challenge']);
      expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
      expect((await app.tokens.read())!.accessToken, 'tok-new');
    }, variant: _android);
  }

  testWidgets('a refusal in the link is shown in Arabic; a link this app did not ask for is refused', (t) async {
    final app = await _open(t, _all, language: 'ar');
    final links = (app.links as FakeLinks).controller;
    await _tap(t, 'signin.facebook');
    links.add(Uri.parse('kinanshop://signin?login_error=${Uri.encodeComponent('Facebook sign-in is not set up yet')}'));
    await t.pumpAndSettle();
    expect(find.text('الدخول عبر فيسبوك غير مُعدّ بعد'), findsOneWidget);
    links.add(Uri.parse('kinanshop://signin?code=planted'));
    await t.pumpAndSettle();
    expect(find.text('انتهت صلاحية رابط الدخول. حاول مرة أخرى.'), findsOneWidget);
    expect(app.adapter.to('/api/auth/google/handoff'), isEmpty);
    expect(await app.tokens.read(), isNull);
  }, variant: _android);

  testWidgets('WhatsApp: number, code, signed in', (t) async {
    final app = await _open(t, _all);
    await _tap(t, 'signin.whatsapp');
    await t.enterText(_key('whatsapp.phone'), ' +356 7912 3456 ');
    await _tap(t, 'whatsapp.submit');
    expect(app.adapter.to('/api/auth/phone/start').single.data, {'phone': '+356 7912 3456', 'channel': 'whatsapp', 'lang': 'en'});
    await t.enterText(_key('whatsapp.code'), '12345');
    await _tap(t, 'whatsapp.submit');
    expect(app.adapter.to('/api/auth/phone/verify'), isEmpty, reason: 'five digits only');
    await t.enterText(_key('whatsapp.code'), '123456');
    await t.enterText(_key('whatsapp.name'), 'Lina');
    await _tap(t, 'whatsapp.submit');
    expect(app.adapter.to('/api/auth/phone/verify').single.data, {'phone': '+356 7912 3456', 'code': '123456', 'name': 'Lina'});
    expect(_key('whatsapp.code'), findsNothing);
    expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
  }, variant: _android);

  testWidgets('WhatsApp: a wrong code is said in Arabic and nothing is stored', (t) async {
    final app = await _open(t, _all, language: 'ar', wrongCode: true);
    await _tap(t, 'signin.whatsapp');
    await t.enterText(_key('whatsapp.phone'), '+35679123456');
    await _tap(t, 'whatsapp.submit');
    await t.enterText(_key('whatsapp.code'), '000000');
    await _tap(t, 'whatsapp.submit');
    expect(find.text('الرمز غير صحيح'), findsOneWidget);
    expect(await app.tokens.read(), isNull);
  }, variant: _android);

  testWidgets('nothing that is not set up is shown', (t) async {
    await _open(t, const {
      'google_native': false,
      'app_signin': {
        'google': ['ship'],
        'facebook': <String>[],
      },
    });
    for (final k in ['google', 'apple', 'facebook', 'whatsapp']) {
      expect(_key('signin.$k'), findsNothing);
    }
  }, variant: _android);

  testWidgets('iOS keeps the system sheet for Apple', (t) async {
    final app = await _open(t, {..._all, 'apple_signin': true});
    await _tap(t, 'signin.apple');
    expect(app.external, isEmpty);
    expect(app.adapter.to('/api/auth/apple'), hasLength(1));
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('iOS without Apple on the server: no Google or Facebook, but email and WhatsApp', (t) async {
    await _open(t, {..._all, 'apple_signin': false, 'google_native': true});
    for (final k in ['apple', 'google', 'facebook']) {
      expect(_key('signin.$k'), findsNothing);
    }
    expect(_key('signin.whatsapp'), findsOneWidget);
    expect(_key('signin.email'), findsOneWidget);
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
}
