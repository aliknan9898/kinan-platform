// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/features/auth/data/social/apple_sign_in_service.dart';
import 'package:kinan_shop/features/auth/domain/auth_failure.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  const user = {'id': 'u1', 'email': 'a@example.test', 'name': 'A', 'role': 'buyer'};

  test('wrong password at sign-in: invalidCredentials; a stale stored session is neither sent nor cleared', () async {
    final app = TestApp((o, _) => json(401, {'error': 'Wrong email or password'}), session: const AuthTokens(accessToken: 'tok_stale'));
    addTearDown(app.dispose);
    await expectLater(
      app.container.read(authControllerProvider).signInWithEmail('a@example.test', 'bad'),
      throwsA(isA<AuthFailure>().having((f) => f.kind, 'kind', AuthFailureKind.invalidCredentials)),
    );
    expect(app.adapter.calls.single.headers['Authorization'], isNull);
    expect(await app.tokens.read(), const AuthTokens(accessToken: 'tok_stale'));
  });

  test('register creates a buyer, then signs in (the register answer has no session)', () async {
    final app = TestApp((o, _) => o.uri.path == '/api/auth/register' ? json(200, user) : json(200, {'token': 'tok_new', 'user': user}));
    addTearDown(app.dispose);
    await app.container.read(authControllerProvider).register(email: ' a@example.test ', password: 'pw-123456', name: 'A');
    expect(app.adapter.calls.map((c) => c.path), ['/api/auth/register', '/api/auth/login']);
    expect(app.adapter.calls.first.data, {'email': 'a@example.test', 'password': 'pw-123456', 'name': 'A', 'role': 'buyer'});
    expect(await app.tokens.read(), const AuthTokens(accessToken: 'tok_new'));
    expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
  });

  test('Sign in with Apple sends the RAW nonce (Apple only saw its SHA-256) and stores the session', () async {
    final app = TestApp((o, _) => json(200, {'token': 'tok_apple', 'user': user}));
    addTearDown(app.dispose);
    await app.container.read(authControllerProvider).signInWithApple('ar');
    final c = app.adapter.calls.single;
    expect(c.path, '/api/auth/apple');
    expect(c.data, {
      'identity_token': 'apple-id-token',
      'nonce': 'raw-nonce-123',
      'authorization_code': 'code',
      'name': 'Test',
      'lang': 'ar',
    });
    expect(await app.tokens.read(), const AuthTokens(accessToken: 'tok_apple'));
  });

  test('Google: the ID token goes to the native endpoint; cancelling makes no request and changes nothing', () async {
    final app = TestApp((o, _) => json(200, {'token': 'tok_g', 'user': user}));
    addTearDown(app.dispose);
    app.google.token = null;
    await expectLater(
      app.container.read(authControllerProvider).signInWithGoogle('en'),
      throwsA(isA<AuthFailure>().having((f) => f.kind, 'kind', AuthFailureKind.cancelled)),
    );
    expect(app.adapter.calls, isEmpty);
    expect(app.container.read(sessionProvider), const GuestState());
    app.google.token = 'gid';
    await app.container.read(authControllerProvider).signInWithGoogle('en');
    expect(app.adapter.calls.single.data, {'id_token': 'gid', 'lang': 'en'});
  });

  test('phone code sign-in: start then verify', () async {
    final app = TestApp((o, _) => o.uri.path.endsWith('start') ? json(200, {'sent': true}) : json(200, {'token': 't', 'user': user}));
    addTearDown(app.dispose);
    final auth = app.container.read(authControllerProvider);
    await auth.startPhoneSignIn('+447700900000', 'en');
    await auth.verifyPhoneCode('+447700900000', '123456');
    expect(app.adapter.calls.last.data, {'phone': '+447700900000', 'code': '123456'});
    expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
  });

  test('rate limit and unconfigured provider map to their own kinds', () async {
    final app = TestApp((o, _) => o.uri.path.endsWith('start') ? json(429, {'error': 'Too many'}) : json(503, {'error': 'Not set up'}));
    addTearDown(app.dispose);
    final auth = app.container.read(authControllerProvider);
    await expectLater(
      auth.startPhoneSignIn('+44', 'en'),
      throwsA(isA<AuthFailure>().having((f) => f.kind, 'k', AuthFailureKind.rateLimited)),
    );
    await expectLater(auth.signInWithGoogle('en'), throwsA(isA<AuthFailure>().having((f) => f.kind, 'k', AuthFailureKind.notAvailable)));
  });

  test('nonce helpers: 43 URL-safe chars, fresh each time; SHA-256 hex', () {
    final a = generateNonce();
    expect(a, matches(RegExp(r'^[A-Za-z0-9_-]{43}$')));
    expect(generateNonce(), isNot(a));
    expect(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
}
