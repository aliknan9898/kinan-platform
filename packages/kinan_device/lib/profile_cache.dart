// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:kinan_core/core/session/auth_state.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:kinan_core/core/session/profile_cache.dart';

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
