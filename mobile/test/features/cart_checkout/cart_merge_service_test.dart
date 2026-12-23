// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/features/cart_checkout/data/local_cart_store.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_merge_service.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_repository.dart';

CartLine l(String id, int qty) => CartLine(listingId: id, qty: qty);

class FakeRemote implements RemoteCartSource {
  FakeRemote([this.server = const []]);
  List<CartLine> server;
  bool failFetch = false;
  bool failReplace = false;
  int replaces = 0;
  @override
  Future<List<CartLine>> fetch() async => failFetch ? throw Exception('offline') : server;
  @override
  Future<void> replace(List<CartLine> lines) async {
    if (failReplace) throw Exception('503');
    replaces++;
    server = lines;
  }
}

void main() {
  test('guest cart is merged into the account: server and phone both end with the merged cart', () async {
    final local = InMemoryLocalCartStore(LocalCart([l('G', 2), l('S', 1)]));
    final remote = FakeRemote([l('S', 3), l('A', 1)]);
    final r = await CartMergeService(local: local, remote: remote).merge();
    expect(r.synced, isTrue);
    expect(r.lines, [l('G', 2), l('S', 3), l('A', 1)]);
    expect(remote.server, r.lines);
    expect(local.cart.lines, r.lines);
    expect(local.cart.syncPending, isFalse);
  });

  test('running the merge again (retry / second sign-in) never doubles quantities and sends nothing new', () async {
    final local = InMemoryLocalCartStore(LocalCart([l('G', 2)]));
    final remote = FakeRemote([l('G', 1)]);
    final svc = CartMergeService(local: local, remote: remote);
    await svc.merge();
    await svc.merge();
    await svc.merge();
    expect(remote.server, [l('G', 2)]);
    expect(remote.replaces, 1);
  });

  test('empty guest cart: the account cart is downloaded, nothing is written', () async {
    final local = InMemoryLocalCartStore();
    final remote = FakeRemote([l('A', 4)]);
    final r = await CartMergeService(local: local, remote: remote).merge();
    expect(r.lines, [l('A', 4)]);
    expect(remote.replaces, 0);
    expect(local.cart.lines, [l('A', 4)]);
  });

  test('server unreachable on GET: guest lines are kept and marked for sync', () async {
    final local = InMemoryLocalCartStore(LocalCart([l('G', 2)]));
    final remote = FakeRemote([l('A', 1)])..failFetch = true;
    final r = await CartMergeService(local: local, remote: remote).merge();
    expect(r.synced, isFalse);
    expect(local.cart.lines, [l('G', 2)]);
    expect(local.cart.syncPending, isTrue);
  });

  test('PUT fails: the merged cart stays on the phone (pending); the next merge completes it', () async {
    final local = InMemoryLocalCartStore(LocalCart([l('G', 2)]));
    final remote = FakeRemote([l('A', 1)])..failReplace = true;
    final svc = CartMergeService(local: local, remote: remote);
    final first = await svc.merge();
    expect(first.synced, isFalse);
    expect(local.cart.lines, [l('G', 2), l('A', 1)]);
    expect(local.cart.syncPending, isTrue);
    expect(remote.server, [l('A', 1)]);

    remote.failReplace = false;
    final second = await svc.merge();
    expect(second.synced, isTrue);
    expect(remote.server, [l('G', 2), l('A', 1)]);
    expect(local.cart.syncPending, isFalse);
  });
}
