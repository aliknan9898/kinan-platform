// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart' show ResponseBody;
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/account_compliance/account_compliance_module.dart';
import 'package:kinan_shop/features/account_compliance/domain/account_deletion_service.dart';
import 'package:kinan_shop/features/auth/domain/reauth_proof.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_repository.dart';
import 'package:kinan_shop/features/cart_checkout/presentation/cart_controller.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// Account deletion through the real providers, interceptors and wiring: what is left on the phone afterwards.
void main() {
  const me = SessionUser(id: 'u1', email: 'a@example.test', name: 'A', role: 'buyer');
  const userJson = {'id': 'u1', 'email': 'a@example.test', 'name': 'A', 'role': 'buyer'};

  Future<TestApp> signedIn(ResponseBody Function(String route, Object? body) answer) async {
    final app = TestApp((o, _) => answer('${o.method} ${o.uri.path}', o.data), session: const AuthTokens(accessToken: 'tok_old'));
    app.profile.value = me;
    app.cart.cart = const LocalCart([CartLine(listingId: 'L1', qty: 2)]);
    app.container.read(cartControllerProvider);
    await app.container.read(sessionProvider.notifier).signedIn(me);
    await settle();
    return app;
  }

  ResponseBody serverCartAnd(String route, ResponseBody Function() other) => switch (route) {
    'GET /api/buyer/cart' => json(200, {'items': <Object>[]}),
    'PUT /api/buyer/cart' => json(200, {'saved': 1}),
    _ => other(),
  };

  test('deleted: tokens, profile, cart, push token and Google SDK account are gone; app is a guest again', () async {
    final app = await signedIn(
      (route, body) => serverCartAnd(route, () => route == 'POST /api/buyer/account/delete' ? json(200, {'deleted': true}) : json(404, {})),
    );
    addTearDown(app.dispose);

    final out = await app.container.read(accountDeletionServiceProvider).deleteAccount(proof: const PasswordProof('pw-123456'));
    await settle();
    await app.container.read(cartControllerProvider.notifier).idle;

    expect(out, isA<DeletionSucceeded>());
    final req = app.adapter.to('/api/buyer/account/delete').single;
    expect(req.method, 'POST');
    expect(req.data, {'confirm': 'DELETE', 'password': 'pw-123456'});
    expect(req.headers['Authorization'], 'Bearer tok_old');
    expect(req.headers['Idempotency-Key'], isNotNull);

    expect(await app.tokens.read(), isNull);
    expect(app.profile.value, isNull);
    expect(app.cart.cart.lines, isEmpty);
    expect(app.container.read(cartControllerProvider).lines, isEmpty);
    expect(app.push.cleared, 1);
    expect(app.google.signOuts, 1);
    expect(app.container.read(sessionProvider), const GuestState());
  });

  test('wrong password (401 bad_password): NOT treated as an expired session — nothing cleared, still signed in', () async {
    final app = await signedIn(
      (route, body) => serverCartAnd(
        route,
        () => route == 'POST /api/buyer/account/delete'
            ? json(401, {'error': 'Your password is not correct', 'code': 'bad_password'})
            : json(404, {}),
      ),
    );
    addTearDown(app.dispose);

    final out = await app.container.read(accountDeletionServiceProvider).deleteAccount(proof: const PasswordProof('wrong'));
    await settle();

    expect((out as DeletionRefused).reason, DeletionRefusal.wrongPassword);
    expect(out.message, 'Your password is not correct');
    expect(await app.tokens.read(), const AuthTokens(accessToken: 'tok_old'));
    expect(app.profile.value, me);
    expect(app.cart.cart.lines, isNotEmpty);
    expect(app.container.read(sessionProvider), const AuthenticatedState(me));
    expect(app.adapter.to('/api/buyer/account/delete'), hasLength(1), reason: 'never auto-repeated');
  });

  test('Google re-auth for the same account: new session replaces the old one, then deletion succeeds', () async {
    final app = await signedIn(
      (route, body) => serverCartAnd(route, () {
        if (route == 'POST /api/auth/google/native') return json(200, {'token': 'tok_new', 'user': userJson});
        if (route == 'POST /api/auth/logout') return json(200, {'ok': true});
        if (route == 'POST /api/buyer/account/delete') return json(200, {'deleted': true});
        return json(404, {});
      }),
    );
    addTearDown(app.dispose);

    final out = await app.container.read(accountDeletionServiceProvider).deleteAccount(proof: const GoogleProof());
    expect(out, isA<DeletionSucceeded>());
    final del = app.adapter.to('/api/buyer/account/delete').single;
    expect(del.headers['Authorization'], 'Bearer tok_new', reason: 'the fresh (< 15 min) session confirms the deletion');
    expect(del.data, {'confirm': 'DELETE'});
    expect(app.adapter.to('/api/auth/logout').single.headers['Authorization'], 'Bearer tok_old');
    expect(await app.tokens.read(), isNull);
  });

  test('Google re-auth returns ANOTHER account: its session is closed, nothing deleted, the phone keeps this account', () async {
    final app = await signedIn(
      (route, body) => serverCartAnd(route, () {
        if (route == 'POST /api/auth/google/native') {
          return json(200, {
            'token': 'tok_stranger',
            'user': {...userJson, 'id': 'u2'},
          });
        }
        if (route == 'POST /api/auth/logout') return json(200, {'ok': true});
        return json(500, {});
      }),
    );
    addTearDown(app.dispose);

    final out = await app.container.read(accountDeletionServiceProvider).deleteAccount(proof: const GoogleProof());
    expect((out as DeletionRefused).reason, DeletionRefusal.accountMismatch);
    expect(app.adapter.to('/api/buyer/account/delete'), isEmpty);
    expect(app.adapter.to('/api/auth/logout').single.headers['Authorization'], 'Bearer tok_stranger');
    expect(await app.tokens.read(), const AuthTokens(accessToken: 'tok_old'));
    expect(app.container.read(sessionProvider), const AuthenticatedState(me));
  });

  test('open orders (409): refused with the server text, nothing cleared', () async {
    final app = await signedIn(
      (route, body) => serverCartAnd(route, () => json(409, {'error': 'You have 1 order(s) on the way.', 'code': 'open_orders'})),
    );
    addTearDown(app.dispose);
    final out = await app.container.read(accountDeletionServiceProvider).deleteAccount(proof: const PasswordProof('pw'));
    expect((out as DeletionRefused).reason, DeletionRefusal.openOrders);
    expect(await app.tokens.read(), isNotNull);
  });
}
