// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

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

/// Where session tokens live. Production: SecureTokenStore only — never SharedPreferences, files or logs.
abstract interface class TokenStore {
  Future<AuthTokens?> read();
  Future<void> write(AuthTokens tokens);
  Future<void> clear();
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
