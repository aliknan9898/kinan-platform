// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';
import 'package:kinan_account/account_deletion.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/network/interceptors/auth_interceptor.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_core/core/storage/token_store.dart';

import '../../../core/reels_paths.dart';
import '../domain/customer_auth.dart';

class CustomerAuthRepositoryImpl implements CustomerAuthRepository {
  CustomerAuthRepositoryImpl({required this.raw, required this.tokens, required this.erasers});

  final ApiClient raw;
  final TokenStore tokens;
  final List<LocalDataEraser> erasers;

  /// Sign-in goes without the stored token: a 401 there means "wrong credentials", not "session expired".
  static final _anonymous = Options(extra: {AuthInterceptor.skipAuth: true});

  @override
  Future<SessionUser> signIn(String email, String password) async => _session(
    await raw.post<Map<String, dynamic>>(
      ReelsPaths.login,
      data: {'email': email.trim(), 'password': password, 'app': 'shop'},
      options: _anonymous,
    ),
  );

  @override
  Future<SessionUser> signInWithBrowserCode(String code, String verifier, {String? sameAs}) async => _session(
    await raw.post<Map<String, dynamic>>(ReelsPaths.googleHandoff, data: {'code': code, 'verifier': verifier}, options: _anonymous),
    sameAs: sameAs,
  );

  @override
  Future<SessionUser> signInWithApple(AppleCredential credential, String lang, {String? sameAs}) async => _session(
    await raw.post<Map<String, dynamic>>(ReelsPaths.apple, data: credential.toJson(lang), options: _anonymous),
    sameAs: sameAs,
  );

  @override
  Future<SessionUser> signInWithPhoneCode(String phone, String code, String name, String lang, {String? sameAs}) async => _session(
    await raw.post<Map<String, dynamic>>(
      ReelsPaths.phoneVerify,
      data: {'phone': phone, 'code': code, if (name.isNotEmpty) 'name': name, 'lang': lang, 'app': 'reels_app'},
      options: _anonymous,
    ),
    sameAs: sameAs,
  );

  Future<SessionUser> _session(Map<String, dynamic> r, {String? sameAs}) async {
    final token = r['token'];
    final user = r['user'];
    if (token is! String || token.isEmpty || user is! Map<String, dynamic>) {
      throw const FormatException('The sign-in answer has no session');
    }
    if (sameAs != null && '${user['id']}' != sameAs) {
      // The session on the phone stays; the new one, of the other account, ends at once.
      try {
        await raw.post<dynamic>(
          ReelsPaths.logout,
          options: Options(headers: {'Authorization': 'Bearer $token'}, extra: {AuthInterceptor.skipAuth: true}),
        );
      } catch (_) {
        // It is not kept anywhere, and expires by itself.
      }
      throw const DifferentAccount();
    }
    await tokens.write(AuthTokens(accessToken: token));
    return _account(user);
  }

  /// A seller or staff account is signed out again at once, on the server too.
  Future<SessionUser> _account(Map<String, dynamic> user) async {
    final u = SessionUser.fromJson(user);
    if (u.role == 'buyer' || user['owner'] == true) return u; // the owner is a customer everywhere, as on the server
    await signOut();
    throw const NotACustomer();
  }

  @override
  Future<SessionUser?> restore() async {
    if (await tokens.read() == null) return null;
    final r = await raw.get<Map<String, dynamic>>(ReelsPaths.me);
    final u = r['user'];
    return _account(u is Map<String, dynamic> ? u : r);
  }

  @override
  Future<void> signOut() async {
    try {
      await raw.post<dynamic>(ReelsPaths.logout, options: Options(extra: {AuthInterceptor.authIsCredentialCheck: true}));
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
