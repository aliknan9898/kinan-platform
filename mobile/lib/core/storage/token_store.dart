// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// The customer's session. [accessToken] is sent as `Authorization: Bearer`. [refreshToken] is only present once the
/// backend issues refresh tokens (today it issues one 30-day session token; see docs/API_CONTRACT.md).
class AuthTokens {
  const AuthTokens({required this.accessToken, this.refreshToken});
  final String accessToken;
  final String? refreshToken;

  @override
  bool operator ==(Object other) => other is AuthTokens && other.accessToken == accessToken && other.refreshToken == refreshToken;
  @override
  int get hashCode => Object.hash(accessToken, refreshToken);

  @override
  String toString() => 'AuthTokens(<redacted>)'; // never print tokens
}

/// Where session tokens live. Production: [SecureTokenStore] only — never SharedPreferences, files or logs.
abstract interface class TokenStore {
  Future<AuthTokens?> read();
  Future<void> write(AuthTokens tokens);
  Future<void> clear();
}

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

/// Test double. Never used in app code.
class InMemoryTokenStore implements TokenStore {
  InMemoryTokenStore([this._tokens]);
  AuthTokens? _tokens;

  @override
  Future<AuthTokens?> read() async => _tokens;
  @override
  Future<void> write(AuthTokens tokens) async => _tokens = tokens;
  @override
  Future<void> clear() async => _tokens = null;
}
