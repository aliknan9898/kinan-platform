// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// The backend with `SIGNUP_EMAIL_CODE=1` (src/emailCode.js): no account without the code from the e-mail.
void main() {
  Finder key(String k) => find.byKey(Key(k));
  Future<void> tap(WidgetTester t, String k) async {
    await t.ensureVisible(key(k));
    await t.tap(key(k));
    await t.pumpAndSettle();
  }

  Future<TestApp> start(WidgetTester t) async {
    final app = TestApp((o, _) {
      switch (o.uri.path) {
        case '/api/auth/register':
          final code = (o.data as Map)['code'];
          if (code == null) return json(428, {'error': 'Confirm your email with the code we send you.', 'code': 'email_code_required'});
          if (code != '123456') return json(400, {'error': 'That code is not right', 'code': 'email_code_wrong'});
          return json(200, {'id': 'u1', 'role': 'buyer'});
        case '/api/auth/email/start':
          return json(200, {'sent': true, 'resend_in': 60});
        case '/api/auth/login':
          return json(200, {
            'token': 'tok-new',
            'user': {'id': 'u1', 'email': 'a@example.test', 'name': 'Lina', 'role': 'buyer'},
          });
      }
      return json(200, {'items': <Object>[]});
    });
    addTearDown(app.dispose);
    t.view
      ..physicalSize = const Size(800, 3000)
      ..devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await t.pumpAndSettle();
    await tap(t, 'tab.account');
    await t.tap(find.text('Create account').first);
    await t.pumpAndSettle();
    await t.enterText(key('signin.name'), 'Lina');
    await t.enterText(key('signin.email'), 'a@example.test');
    await t.enterText(key('signin.password'), 'long-enough');
    await tap(t, 'signin.submit');
    return app;
  }

  testWidgets('a new customer types the code from the e-mail, then is signed in', (t) async {
    final app = await start(t);
    expect(key('signin.codeTitle'), findsOneWidget);
    expect((app.adapter.to('/api/auth/email/start').single.data! as Map)['email'], 'a@example.test');
    await tap(t, 'signin.submit');
    expect(app.adapter.to('/api/auth/register'), hasLength(1), reason: 'no code, no request');
    await t.enterText(key('signin.code'), '000000');
    await tap(t, 'signin.submit');
    expect(find.text('That code is not right'), findsOneWidget);
    expect(app.container.read(sessionProvider).isSignedIn, isFalse);
    await t.enterText(key('signin.code'), '123456');
    await tap(t, 'signin.submit');
    await t.pumpAndSettle();
    expect((app.adapter.to('/api/auth/register').last.data! as Map)['code'], '123456');
    expect(app.container.read(sessionProvider).isSignedIn, isTrue);
  });

  testWidgets('another address goes back to the form and starts again without the old code', (t) async {
    final app = await start(t);
    await tap(t, 'signin.codeAgain');
    expect(app.adapter.to('/api/auth/email/start'), hasLength(2));
    await tap(t, 'signin.codeOther');
    expect(key('signin.codeTitle'), findsNothing);
    await t.enterText(key('signin.email'), 'b@example.test');
    await tap(t, 'signin.submit');
    final last = app.adapter.to('/api/auth/register').last.data! as Map;
    expect(last['email'], 'b@example.test');
    expect(last.containsKey('code'), isFalse);
    expect(find.textContaining('b@example.test'), findsOneWidget);
  });
}
