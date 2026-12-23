// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/ship_paths.dart';
import '../domain/staff_account.dart';

class StaffAuthRepositoryImpl implements StaffAuthRepository {
  StaffAuthRepositoryImpl({required this.raw, required this.tokens, required this.erasers});

  final ApiClient raw;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  @override
  Future<StaffAccount> signIn(String email, String password) async {
    final r = await raw.post<Map<String, dynamic>>(
      ShipPaths.login,
      data: {'email': email.trim(), 'password': password},
      options: _anonymous,
    );
    return _session(r);
  }

  @override
  Future<StaffAccount> signInWithGoogleCode(String code, String verifier) async {
    final r = await raw.post<Map<String, dynamic>>(
      ShipPaths.googleHandoff,
      data: {'code': code, 'verifier': verifier},
      options: _anonymous,
    );
    return _session(r);
  }

  @override
  Future<StaffAccount> signInWithApple(AppleCredential credential, String lang) async =>
      _session(await raw.post<Map<String, dynamic>>(ShipPaths.apple, data: credential.toJson(lang), options: _anonymous));

  Future<StaffAccount> _session(Map<String, dynamic> r) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    await tokens.write(AuthTokens(accessToken: token));
    return StaffAccount(SessionUser.fromJson(user));
  }

  @override
  Future<StaffAccount?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(ShipPaths.me);
    final u = r['user'] is Map<String, dynamic> ? r['user'] as Map<String, dynamic> : r;
    return StaffAccount(SessionUser.fromJson(u));
  }

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(ShipPaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
    } catch (_) {
      // Offline or already expired: the local wipe below still signs out.
    }
    for (final e in erasers) {
      try {
        await e.erase();
      } catch (_) {
        // Keep erasing the rest.
      }
    }
  }
}
