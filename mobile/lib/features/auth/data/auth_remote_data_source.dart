// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/interceptors/auth_interceptor.dart';
import '../../../core/session/auth_state.dart';

/// A new session from the backend: an opaque bearer token (30 days, no refresh token yet) and the user.
class SessionPayload {
  const SessionPayload(this.token, this.user);
  final String token;
  final SessionUser user;
}

/// Backend auth routes (paths relative to `API_PREFIX`). Sign-in calls go WITHOUT the stored token
/// ([AuthInterceptor.skipAuth]): a 401 there means "wrong credentials", never "your old session expired".
class AuthRemoteDataSource {
  AuthRemoteDataSource(this._api);
  final ApiClient _api;

  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  Future<SessionPayload> login(String email, String password) async =>
      _session(await _api.post<Map<String, dynamic>>('auth/login', data: {'email': email, 'password': password}, options: _anonymous));

  Future<void> register({required String email, required String password, required String name, String? code}) => _api.post<dynamic>(
    'auth/register',
    data: {'email': email, 'password': password, 'name': name, 'role': 'buyer', 'code': ?code},
    options: _anonymous,
  );

  Future<void> emailCode(String email, String lang) =>
      _api.post<dynamic>('auth/email/start', data: {'email': email, 'lang': lang}, options: _anonymous);

  Future<void> phoneStart(String phone, String lang) =>
      _api.post<dynamic>('auth/phone/start', data: {'phone': phone, 'lang': lang}, options: _anonymous);

  Future<SessionPayload> phoneVerify(String phone, String code, String? name) async => _session(
    await _api.post<Map<String, dynamic>>(
      'auth/phone/verify',
      data: {'phone': phone, 'code': code, if (name != null && name.isNotEmpty) 'name': name},
      options: _anonymous,
    ),
  );

  Future<SessionPayload> google(String idToken, String lang) async =>
      _session(await _api.post<Map<String, dynamic>>('auth/google/native', data: {'id_token': idToken, 'lang': lang}, options: _anonymous));

  Future<SessionPayload> browserHandoff(String code, String verifier) async => _session(
    await _api.post<Map<String, dynamic>>('auth/google/handoff', data: {'code': code, 'verifier': verifier}, options: _anonymous),
  );

  Future<SessionPayload> apple({
    required String identityToken,
    required String rawNonce,
    String? authorizationCode,
    String? name,
    required String lang,
  }) async => _session(
    await _api.post<Map<String, dynamic>>(
      'auth/apple',
      data: {'identity_token': identityToken, 'nonce': rawNonce, 'authorization_code': ?authorizationCode, 'name': ?name, 'lang': lang},
      options: _anonymous,
    ),
  );

  Future<SessionUser> me() async {
    final r = await _api.get<Map<String, dynamic>>('me');
    final u = r['user'] is Map<String, dynamic> ? r['user'] as Map<String, dynamic> : r;
    return SessionUser.fromJson(u);
  }

  /// Logs out the stored session. A 401 here is not "session expired" news: the caller is signing out anyway.
  Future<void> logoutCurrent() => _api.post<dynamic>('auth/logout', options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));

  /// Logs out a session that is NOT the stored one (e.g. a re-auth that returned another account).
  Future<void> logoutToken(String token) => _api.post<dynamic>(
    'auth/logout',
    options: Options(extra: {AuthInterceptor.skipAuth: true}, headers: {'Authorization': 'Bearer $token'}),
  );

  static SessionPayload _session(Map<String, dynamic> r) {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    return SessionPayload(token, SessionUser.fromJson(user));
  }
}
