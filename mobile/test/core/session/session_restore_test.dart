// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  const me = SessionUser(id: 'u1', email: 'buyer@example.test', name: 'Buyer', role: 'buyer');
  const session = AuthTokens(accessToken: 'tok_u1');

  test('no stored session: guest, and no network call at all', () async {
    final app = TestApp((o, _) => json(500, {}));
    addTearDown(app.dispose);
    await app.container.read(authControllerProvider).restore();
    expect(app.container.read(sessionProvider), const GuestState());
    expect(app.adapter.calls, isEmpty);
  });

  test('stored session: signed in from the cache at once, then refreshed from GET me', () async {
    final app = TestApp(
      (o, _) => json(200, {
        'user': {...me.toJson(), 'name': 'Buyer Renamed'},
      }),
      session: session,
    );
    addTearDown(app.dispose);
    app.profile.value = me;
    await app.container.read(authControllerProvider).restore();
    expect((app.container.read(sessionProvider) as AuthenticatedState).user.name, 'Buyer Renamed');
    expect(app.profile.value?.name, 'Buyer Renamed');
  });

  test('offline at start: stays signed in with the cached profile (nothing is cleared)', () async {
    final app = TestApp((o, _) => offline(o), session: session);
    addTearDown(app.dispose);
    app.profile.value = me;
    await app.container.read(authControllerProvider).restore();
    expect(app.container.read(sessionProvider), const AuthenticatedState(me));
    expect(await app.tokens.read(), isNotNull);
  });

  test('the server ended the session: expired state, token and profile cleared, browsing continues', () async {
    final app = TestApp((o, _) => json(401, {'error': 'Sign in again'}), session: session);
    addTearDown(app.dispose);
    app.profile.value = me;
    await app.container.read(authControllerProvider).restore();
    await settle();
    final s = app.container.read(sessionProvider);
    expect(s, const ExpiredState(me));
    expect(s.isSignedIn, isFalse);
    expect(s.canBrowse, isTrue);
    expect(await app.tokens.read(), isNull);
    expect(app.profile.value, isNull);
  });
}
