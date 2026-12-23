// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../domain/cart_repository.dart';
import 'cart_json.dart';

/// The cart on the phone, in SharedPreferences (iOS UserDefaults — declared in PrivacyInfo.xcprivacy as CA92.1).
/// Holds product ids, quantities and titles only: no tokens, no personal data. Wiped on sign-out and deletion.
class PrefsLocalCartStore implements LocalCartStore {
  PrefsLocalCartStore([SharedPreferencesAsync? prefs]) : _prefs = prefs ?? SharedPreferencesAsync();
  static const key = 'kinan.cart.v1';
  final SharedPreferencesAsync _prefs;

  @override
  Future<LocalCart> load() async {
    final raw = await _prefs.getString(key);
    if (raw == null) return LocalCart.empty;
    try {
      final j = jsonDecode(raw);
      if (j is! Map) return LocalCart.empty;
      return LocalCart(cartLinesFromJson(j['items']), syncPending: j['sync_pending'] == true);
    } on FormatException {
      return LocalCart.empty;
    }
  }

  @override
  Future<void> save(LocalCart cart) =>
      _prefs.setString(key, jsonEncode({'items': cart.lines.map(cartLineToJson).toList(), 'sync_pending': cart.syncPending}));

  @override
  Future<void> clear() => _prefs.remove(key);
}

/// For tests.
class InMemoryLocalCartStore implements LocalCartStore {
  InMemoryLocalCartStore([this.cart = LocalCart.empty]);
  LocalCart cart;
  @override
  Future<LocalCart> load() async => cart;
  @override
  Future<void> save(LocalCart cart) async => this.cart = cart;
  @override
  Future<void> clear() async => cart = LocalCart.empty;
}
