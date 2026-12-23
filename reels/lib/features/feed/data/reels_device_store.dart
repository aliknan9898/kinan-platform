// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:kinan_core/core/preferences/app_preferences.dart';

import '../domain/taste.dart';
import 'cart_json.dart';

/// The same keys as the website's local storage.
class PreferencesReelsStore implements ReelsDeviceStore {
  PreferencesReelsStore(this._prefs);
  final PreferencesStore _prefs;

  static const tasteKey = 'kinan_reels_sig', seenKey = 'kinan_reels_seen', cartKey = 'kinan_cart', onboardedKey = 'kinan_reels_onboarded';

  Future<Object?> _read(String key) async {
    try {
      final raw = (await _prefs.readAll({key}))[key];
      return raw == null ? null : jsonDecode(raw);
    } catch (_) {
      return null; // unreadable: start fresh
    }
  }

  @override
  Future<GuestTaste> taste() async => switch (await _read(tasteKey)) {
    final Map<String, dynamic> j => GuestTaste.fromJson(j),
    _ => const GuestTaste(),
  };
  @override
  Future<void> setTaste(GuestTaste taste) => _prefs.write(tasteKey, taste.isEmpty ? null : jsonEncode(taste.toJson()));
  @override
  Future<List<String>> seen() async => switch (await _read(seenKey)) {
    final List<dynamic> l => l.whereType<String>().toList(),
    _ => const [],
  };
  @override
  Future<void> setSeen(List<String> ids) => _prefs.write(seenKey, ids.isEmpty ? null : jsonEncode(ids));
  @override
  Future<List<CartLine>> cart() async => cartFromJson(await _read(cartKey));
  @override
  Future<void> setCart(List<CartLine> lines) => _prefs.write(cartKey, lines.isEmpty ? null : jsonEncode(cartToJson(lines)));
  @override
  Future<bool> onboarded() async => await _read(onboardedKey) == true;
  @override
  Future<void> setOnboarded({required bool done}) => _prefs.write(onboardedKey, done ? 'true' : null);
  @override
  Future<void> erase() async {
    for (final k in [tasteKey, seenKey, cartKey]) {
      await _prefs.write(k, null);
    }
  }
}
