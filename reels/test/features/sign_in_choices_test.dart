// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_account/delete_account_screen.dart';
import 'package:kinan_reels/features/access/presentation/sign_in_screen.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/reels_test_app.dart';

ReelsServer _server() => ReelsServer()
  ..browserSignIns = ['google', 'facebook', 'apple']
  ..whatsApp = true;
final _android = TargetPlatformVariant.only(TargetPlatform.android);
Finder _key(String k) => find.byKey(Key(k));

Future<void> _tap(WidgetTester t, String key) async {
  await t.ensureVisible(_key(key));
  await tapKey(t, key);
}

Future<ReelsTestApp> _signInScreen(WidgetTester t, ReelsServer server, {String language = 'en'}) async {
  final app = ReelsTestApp(server.call, signedIn: false, language: language);
  await app.pump(t, size: const Size(400, 1400));
  await tapKey(t, 'top.settings');
  await _tap(t, 'settings.signin');
  expect(find.byType(SignInScreen), findsOneWidget);
  return app;
}

void main() {
  for (final p in ['facebook', 'apple']) {
    testWidgets('$p opens the browser and the link back signs in', (t) async {
      final app = await _signInScreen(t, _server());
      await _tap(t, 'signin.$p');
      expect(app.external.single.path, '/auth/$p');
      expect(app.external.single.queryParameters['app'], 'reels_app');
      app.links.add(Uri.parse('kinanreels://signin?code=${'c' * 43}'));
      await settle(t);
      expect(find.byType(SignInScreen), findsNothing);
      expect((await app.tokens.read())!.accessToken, 'tok');
    }, variant: _android);
  }

  testWidgets('WhatsApp signs in and closes both screens', (t) async {
    final app = await _signInScreen(t, _server(), language: 'ar');
    expect(t.getTopLeft(_key('signin.whatsapp')).dy, greaterThan(t.getBottomLeft(_key('signin.google')).dy));
    await _tap(t, 'signin.whatsapp');
    await t.enterText(_key('whatsapp.phone'), '+35679123456');
    await tapKey(t, 'whatsapp.submit');
    await t.enterText(_key('whatsapp.code'), '123456');
    await tapKey(t, 'whatsapp.submit');
    expect(app.adapter.to('/api/auth/phone/start').single.data, {'phone': '+35679123456', 'channel': 'whatsapp', 'lang': 'ar'});
    expect(app.adapter.to('/api/auth/phone/verify').single.data, {
      'phone': '+35679123456',
      'code': '123456',
      'lang': 'ar',
      'app': 'reels_app',
    });
    expect(_key('whatsapp.code'), findsNothing);
    expect(find.byType(SignInScreen), findsNothing);
    expect((await app.tokens.read())!.accessToken, 'tok');
  }, variant: _android);

  testWidgets('nothing that is not set up is shown', (t) async {
    await _signInScreen(t, ReelsServer());
    for (final k in ['apple', 'facebook', 'whatsapp']) {
      expect(_key('signin.$k'), findsNothing);
    }
  }, variant: _android);

  group('deleting an account without a password', () {
    Future<ReelsTestApp> open(WidgetTester t, {bool other = false}) async {
      final s = _server();
      s.deletion = {...s.deletion, 'needs_password': false};
      final app = ReelsTestApp(s.call);
      await app.pump(t, size: const Size(400, 1600));
      await tapKey(t, 'top.settings');
      await _tap(t, 'settings.deleteAccount');
      if (other) s.user = {...customer, 'id': 'someone-else'};
      await _tap(t, 'delete.understand');
      return app;
    }

    Iterable<Object?> deletions(ReelsTestApp app) => app.adapter.to('/api/buyer/account/delete').where((c) => c.method == 'POST');

    testWidgets('Facebook confirms in the browser', (t) async {
      final app = await open(t);
      await _tap(t, 'signin.facebook');
      expect(app.external.single.path, '/auth/facebook');
      expect(deletions(app), isEmpty);
      app.links.add(Uri.parse('kinanreels://signin?code=${'c' * 43}'));
      await settle(t);
      expect(deletions(app), hasLength(1));
      expect(find.byType(DeleteAccountScreen), findsNothing);
    }, variant: _android);

    for (final other in [false, true]) {
      testWidgets('WhatsApp confirms with a code${other ? '; another account is refused' : ''}', (t) async {
        final app = await open(t, other: other);
        await _tap(t, 'signin.whatsapp');
        await t.enterText(_key('whatsapp.phone'), '+35679123456');
        await tapKey(t, 'whatsapp.submit');
        expect(_key('whatsapp.name'), findsNothing);
        await t.enterText(_key('whatsapp.code'), '123456');
        await tapKey(t, 'whatsapp.submit');
        expect(deletions(app), hasLength(other ? 0 : 1));
        expect(_key('whatsapp.error'), other ? findsOneWidget : findsNothing);
        expect(await app.tokens.read(), other ? isNotNull : isNull);
      }, variant: _android);
    }
  });
}
