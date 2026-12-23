// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../cart_module.dart';
import '../domain/cart_line.dart';
import '../domain/cart_repository.dart';

class CartState {
  const CartState({this.lines = const [], this.syncPending = false, this.loading = true});
  final List<CartLine> lines;
  final bool syncPending;
  final bool loading;
  int get itemCount => lines.fold(0, (n, l) => n + l.qty);
}

final cartControllerProvider = NotifierProvider<CartController, CartState>(CartController.new);

/// The cart for guests AND customers. Guests keep it on the phone only. When a sign-in completes (any state →
/// [AuthenticatedState]) the guest cart is merged into the account's cart ([CartMergeService]); when the session ends
/// (sign-out, expiry, deletion) the phone's copy is cleared so the next person on this phone starts empty.
/// Operations run one at a time, in order.
class CartController extends Notifier<CartState> {
  Future<void> _tail = Future.value();

  @override
  CartState build() {
    ref.listen<AuthState>(sessionProvider, (prev, next) {
      final wasIn = prev is AuthenticatedState;
      if (next is AuthenticatedState && (!wasIn || prev.user.id != next.user.id)) {
        unawaited(_serial(_mergeIntoAccount));
      } else if (wasIn && next is! AuthenticatedState) {
        unawaited(_serial(_clearLocal));
      }
    });
    unawaited(_serial(_load));
    // Created while already signed in: sync with the account before any edit can PUT a stale cart over it.
    if (ref.read(sessionProvider) is AuthenticatedState) unawaited(_serial(_mergeIntoAccount));
    return const CartState();
  }

  /// Completes when every queued cart operation has finished (tests, checkout).
  Future<void> get idle => _tail;

  Future<void> add(CartLine line) => _serial(() async {
    final lines = [...state.lines];
    final i = lines.indexWhere((l) => l.key == line.key);
    if (i >= 0) {
      lines[i] = lines[i].copyWith(qty: (lines[i].qty + line.qty).clamp(1, CartLine.maxQty));
    } else if (lines.length < CartLine.maxLines) {
      lines.add(line.copyWith(qty: line.qty.clamp(1, CartLine.maxQty)));
    }
    await _persist(lines);
  });

  Future<void> setQty(String key, int qty) => _serial(() async {
    final lines = [
      for (final l in state.lines)
        if (l.key != key) l else if (qty > 0) l.copyWith(qty: qty.clamp(1, CartLine.maxQty)),
    ];
    await _persist(lines);
  });

  Future<void> remove(String key) => setQty(key, 0);

  /// Empties the cart after an order was placed (the order now holds the items), on this phone and in the account.
  Future<void> clearAfterOrder() => _serial(() => _persist(const []));

  /// Retries a pending sync (e.g. when the app comes back online or before checkout).
  Future<void> syncNow() => _serial(() async {
    if (ref.read(sessionProvider) is AuthenticatedState) await _mergeIntoAccount();
  });

  Future<void> _load() async {
    final c = await ref.read(localCartStoreProvider).load();
    state = CartState(lines: c.lines, syncPending: c.syncPending, loading: false);
  }

  Future<void> _mergeIntoAccount() async {
    final r = await ref.read(cartMergeServiceProvider).merge();
    state = CartState(lines: r.lines, syncPending: !r.synced, loading: false);
  }

  Future<void> _clearLocal() async {
    await ref.read(localCartStoreProvider).clear();
    state = const CartState(loading: false);
  }

  Future<void> _persist(List<CartLine> lines) async {
    final local = ref.read(localCartStoreProvider);
    final signedIn = ref.read(sessionProvider) is AuthenticatedState;
    var pending = false;
    if (signedIn) {
      try {
        await ref.read(remoteCartSourceProvider).replace(lines);
      } catch (_) {
        pending = true;
      }
    }
    await local.save(LocalCart(lines, syncPending: pending));
    state = CartState(lines: lines, syncPending: pending, loading: false);
  }

  Future<void> _serial(Future<void> Function() op) {
    final next = _tail.then((_) => op()).catchError((Object _) {});
    _tail = next;
    return next;
  }
}
