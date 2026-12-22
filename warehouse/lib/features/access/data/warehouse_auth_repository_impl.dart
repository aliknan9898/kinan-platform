// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/warehouse_paths.dart';
import '../domain/warehouse_account.dart';

class WhAuthRepositoryImpl implements WhAuthRepository {
  WhAuthRepositoryImpl({required this.raw, required this.tokens, required this.erasers});

  final ApiClient raw;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  @override
  Future<WhAccount> signIn(String email, String password) async {
    final r = await raw.post<Map<String, dynamic>>(
      WhPaths.login,
      data: {'email': email.trim(), 'password': password, 'app': 'warehouse'},
      options: _anonymous,
    );
    return _session(r);
  }

  Future<WhAccount> _session(Map<String, dynamic> r) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    await tokens.write(AuthTokens(accessToken: token));
    final account = WhAccount.fromJson(user);
    if (!account.isStaff) {
      // A customer or seller account: end the session it just opened; KINAN Warehouse is for the warehouse team only.
      await signOut();
      throw const NotStaffAccount();
    }
    return account;
  }

  @override
  Future<WhAccount?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(WhPaths.me);
    final u = r['user'] is Map<String, dynamic> ? r['user'] as Map<String, dynamic> : r;
    final account = WhAccount.fromJson(u);
    if (!account.isStaff) {
      await signOut();
      return null;
    }
    return account;
  }

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(WhPaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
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
