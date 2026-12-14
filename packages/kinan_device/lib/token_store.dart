// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:kinan_core/core/storage/token_store.dart';

/// iOS Keychain / Android Keystore via flutter_secure_storage.
class SecureTokenStore implements TokenStore {
  SecureTokenStore([FlutterSecureStorage? storage])
    : _storage =
          storage ??
          const FlutterSecureStorage(
            // Readable after the first unlock (background refresh), never synced to iCloud or another device.
            iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
            aOptions: AndroidOptions(),
          );

  final FlutterSecureStorage _storage;
  static const _access = 'kinan.session.access_token';
  static const _refresh = 'kinan.session.refresh_token';

  @override
  Future<AuthTokens?> read() async {
    final access = await _storage.read(key: _access);
    if (access == null || access.isEmpty) return null;
    return AuthTokens(
      accessToken: access,
      refreshToken: await _storage.read(key: _refresh),
    );
  }

  @override
  Future<void> write(AuthTokens tokens) async {
    await _storage.write(key: _access, value: tokens.accessToken);
    if (tokens.refreshToken == null) {
      await _storage.delete(key: _refresh);
    } else {
      await _storage.write(key: _refresh, value: tokens.refreshToken);
    }
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _access);
    await _storage.delete(key: _refresh);
  }
}
