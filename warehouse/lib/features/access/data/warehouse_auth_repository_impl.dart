// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/warehouse_paths.dart';
import '../domain/warehouse_account.dart';

class WarehouseAuthRepositoryImpl implements WarehouseAuthRepository {
  WarehouseAuthRepositoryImpl({required this.raw, required this.tokens, required this.erasers});

  final ApiClient raw;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  @override
  Future<WarehouseAccount> signIn(String email, String password) async => _session(
    await raw.post<Map<String, dynamic>>(WarehousePaths.login, data: {'email': email.trim(), 'password': password}, options: _anonymous),
  );

  @override
  Future<WarehouseAccount> signInWithGoogleCode(String code, String verifier) async => _session(
    await raw.post<Map<String, dynamic>>(WarehousePaths.googleHandoff, data: {'code': code, 'verifier': verifier}, options: _anonymous),
  );

  Future<WarehouseAccount> _session(Map<String, dynamic> r) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    await tokens.write(AuthTokens(accessToken: token));
    return _account(user);
  }

  /// An account without warehouse access is signed out again at once, on the server too.
  Future<WarehouseAccount> _account(Map<String, dynamic> user) async {
    final u = SessionUser.fromJson(user);
    if (WarehouseAccount.allowed(role: u.role, owner: user['owner'] == true)) return WarehouseAccount(u);
    await signOut();
    throw const NoWarehouseAccess();
  }

  @override
  Future<WarehouseAccount?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(WarehousePaths.me);
    final u = r['user'];
    return _account(u is Map<String, dynamic> ? u : r);
  }

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(WarehousePaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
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
