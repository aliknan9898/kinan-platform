// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'cart_line.dart';

/// The cart kept on the phone (guest cart, and the signed-in customer's copy for offline use).
class LocalCart {
  const LocalCart(this.lines, {this.syncPending = false});
  static const empty = LocalCart([]);
  final List<CartLine> lines;

  /// True when the account's cart on the server has not yet received these lines (offline, server error).
  final bool syncPending;
}

abstract interface class LocalCartStore {
  Future<LocalCart> load();
  Future<void> save(LocalCart cart);
  Future<void> clear();
}

/// The signed-in customer's cart on the server. [replace] overwrites the whole cart (the backend has no per-line API).
abstract interface class RemoteCartSource {
  Future<List<CartLine>> fetch();
  Future<void> replace(List<CartLine> lines);
}
