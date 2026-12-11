// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'auth_state.dart';

/// Last known profile of the signed-in customer, so the app opens signed in while offline. Personal data, so it
/// lives in the Keychain / Keystore like the tokens — never SharedPreferences.
abstract interface class ProfileCache {
  Future<SessionUser?> read();
  Future<void> write(SessionUser user);
  Future<void> clear();
}

class SecureProfileCache implements ProfileCache {
  SecureProfileCache([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device));

  static const _key = 'kinan.session.profile';
  final FlutterSecureStorage _storage;

  @override
  Future<SessionUser?> read() async {
    final raw = await _storage.read(key: _key);
    if (raw == null) return null;
    try {
      final j = jsonDecode(raw);
      if (j is Map<String, dynamic> && j['id'] != null) return SessionUser.fromJson(j);
    } on FormatException {
      // corrupt entry: treated as absent
    }
    return null;
  }

  @override
  Future<void> write(SessionUser user) => _storage.write(key: _key, value: jsonEncode(user.toJson()));

  @override
  Future<void> clear() => _storage.delete(key: _key);
}

/// For tests.
class InMemoryProfileCache implements ProfileCache {
  SessionUser? value;
  @override
  Future<SessionUser?> read() async => value;
  @override
  Future<void> write(SessionUser user) async => value = user;
  @override
  Future<void> clear() async => value = null;
}
