// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'cart_line.dart';
import 'cart_merge.dart';
import 'cart_repository.dart';

class CartMergeResult {
  const CartMergeResult(this.lines, {required this.synced, this.dropped = 0});
  final List<CartLine> lines;

  /// False when the server could not be read or written: the merged cart is kept on the phone and synced later.
  final bool synced;
  final int dropped;
}

/// Guest → account cart merge, run when a sign-in completes (typically at checkout).
///
///   1. read the account cart (GET);  2. [mergeCarts];  3. write the result (PUT, whole cart);  4. keep it locally.
/// Never loses the guest's lines: if the GET or PUT fails, the (merged) lines stay on the phone with
/// `syncPending`, and the next [merge] retries. Safe to run any number of times (max-quantity policy).
class CartMergeService {
  CartMergeService({required this._local, required this._remote});
  final LocalCartStore _local;
  final RemoteCartSource _remote;

  Future<CartMergeResult> merge() async {
    final local = await _local.load();
    final List<CartLine> account;
    try {
      account = await _remote.fetch();
    } catch (_) {
      await _local.save(LocalCart(local.lines, syncPending: local.lines.isNotEmpty));
      return CartMergeResult(local.lines, synced: false);
    }
    final merged = mergeCarts(local.lines, account);
    if (!_sameLines(merged.lines, account)) {
      try {
        await _remote.replace(merged.lines);
      } catch (_) {
        await _local.save(LocalCart(merged.lines, syncPending: true));
        return CartMergeResult(merged.lines, synced: false, dropped: merged.dropped);
      }
    }
    await _local.save(LocalCart(merged.lines));
    return CartMergeResult(merged.lines, synced: true, dropped: merged.dropped);
  }

  static bool _sameLines(List<CartLine> a, List<CartLine> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}
