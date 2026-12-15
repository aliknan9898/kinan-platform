// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:shared_preferences/shared_preferences.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';

class SharedPreferencesStore implements PreferencesStore {
  SharedPreferencesStore([SharedPreferencesAsync? prefs]) : _prefs = prefs ?? SharedPreferencesAsync();
  final SharedPreferencesAsync _prefs;

  @override
  Future<Map<String, String>> readAll(Set<String> keys) async {
    final out = <String, String>{};
    for (final k in keys) {
      final v = await _prefs.getString(k);
      if (v != null) out[k] = v;
    }
    return out;
  }

  @override
  Future<void> write(String key, String? value) => value == null ? _prefs.remove(key) : _prefs.setString(key, value);
}
