// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/presentation/cart_controller.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

/// Guest → customer at checkout, through the real providers, interceptors and wiring (fake HTTP only).
void main() {
  const user = {'id': 'u1', 'email': 'buyer@example.test', 'name': 'Buyer', 'role': 'buyer'};
  late List<Object?> serverCart;
  late TestApp app;

  setUp(() {
    serverCart = [
      {'listing_id': 'L1', 'mp_sku_id': 'red', 'qty': 1, 'title': 'Lamp'},
      {'listing_id': 'L9', 'mp_sku_id': '', 'qty': 2, 'title': 'Mug'},
    ];
    app = TestApp((o, _) {
      switch ('${o.method} ${o.uri.path}') {
        case 'POST /api/auth/login':
          return json(200, {'token': 'tok_u1', 'user': user});
        case 'GET /api/buyer/cart':
          return json(200, {'items': serverCart, 'changed_at': 1});
        case 'PUT /api/buyer/cart':
          serverCart = ((o.data as Map)['items'] as List).cast<Object?>();
          return json(200, {'saved': serverCart.length});
        case 'POST /api/auth/logout':
          return json(200, {'ok': true});
      }
      return json(404, {'error': 'Not found'});
    });
  });
  tearDown(() => app.dispose());

  Future<void> idle() async {
    await settle();
    await app.container.read(cartControllerProvider.notifier).idle;
  }

  test('a guest fills the cart with no account and no network; sign-in merges it into the account', () async {
    final cart = app.container.read(cartControllerProvider.notifier);
    await idle();
    await cart.add(const CartLine(listingId: 'L1', mpSkuId: 'red', qty: 3, title: 'Lamp'));
    await cart.add(const CartLine(listingId: 'L2', qty: 1, title: 'Desk'));
    expect(app.adapter.calls, isEmpty, reason: 'guest cart never touches the server');
    expect(app.container.read(sessionProvider), const GuestState());

    await app.container.read(authControllerProvider).signInWithEmail('buyer@example.test', 'correct horse');
    await idle();

    expect(app.container.read(sessionProvider), isA<AuthenticatedState>());
    expect(app.adapter.to('/api/auth/login').single.headers['Authorization'], isNull);
    final lines = app.container.read(cartControllerProvider).lines;
    expect(lines.map((l) => (l.key, l.qty)), [('L1|red', 3), ('L2|', 1), ('L9|', 2)]);
    expect(serverCart.length, 3, reason: 'the account cart now holds the guest lines');
    expect(app.adapter.to('/api/buyer/cart').where((c) => c.method == 'PUT').single.headers['Authorization'], 'Bearer tok_u1');
    expect(app.cart.cart.syncPending, isFalse);
  });

  test('signed-in edits go to the account cart; sign-out wipes the phone and returns to guest', () async {
    await app.container.read(authControllerProvider).signInWithEmail('buyer@example.test', 'pw-123456');
    await idle();
    await app.container.read(cartControllerProvider.notifier).setQty('L9|', 5);
    expect(serverCart.whereType<Map<String, dynamic>>().firstWhere((m) => m['listing_id'] == 'L9')['qty'], 5);
    expect(serverCart, hasLength(2), reason: 'a cart opened after sign-in syncs first: an edit never wipes the account cart');

    await app.container.read(authControllerProvider).signOut();
    await idle();
    expect(app.container.read(sessionProvider), const GuestState());
    expect(await app.tokens.read(), isNull);
    expect(app.profile.value, isNull);
    expect(app.cart.cart.lines, isEmpty);
    expect(app.container.read(cartControllerProvider).lines, isEmpty);
    expect(app.google.signOuts, 1);
    expect(app.push.cleared, 1);
    expect(app.adapter.to('/api/auth/logout'), hasLength(1));
  });
}
