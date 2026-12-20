// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/admin_paths.dart';
import '../domain/admin_account.dart';

class AdminAuthRepositoryImpl implements AdminAuthRepository {
  AdminAuthRepositoryImpl({required this.raw, required this.tokens, required this.erasers});

  final ApiClient raw;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  @override
  Future<AdminAccount> signIn(String email, String password) async {
    final r = await raw.post<Map<String, dynamic>>(
      AdminPaths.login,
      data: {'email': email.trim(), 'password': password, 'app': 'admin'},
      options: _anonymous,
    );
    return _session(r);
  }

  @override
  Future<AdminAccount> signInWithGoogleCode(String code, String verifier) async {
    final r = await raw.post<Map<String, dynamic>>(
      AdminPaths.googleHandoff,
      data: {'code': code, 'verifier': verifier},
      options: _anonymous,
    );
    return _session(r);
  }

  Future<AdminAccount> _session(Map<String, dynamic> r) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    await tokens.write(AuthTokens(accessToken: token));
    final account = AdminAccount.fromJson(user);
    if (!account.isStaff) {
      // A customer or seller account: end the session it just opened; KINAN Admin is for the team only.
      await signOut();
      throw const NotStaffAccount();
    }
    return account;
  }

  @override
  Future<AdminAccount?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(AdminPaths.me);
    final u = r['user'] is Map<String, dynamic> ? r['user'] as Map<String, dynamic> : r;
    final account = AdminAccount.fromJson(u);
    if (!account.isStaff) {
      await signOut();
      return null;
    }
    return account;
  }

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(AdminPaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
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
