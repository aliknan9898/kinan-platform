// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import '../../storage/token_store.dart';

/// Exchanges a refresh token for a new session. Contract (backend endpoint still to be added, see docs/API_CONTRACT.md):
/// `POST auth/refresh {refresh_token}` → `200 {token, refresh_token}`.
abstract interface class SessionRefresher {
  /// New tokens; `null` when the server REJECTED the refresh token (the session is over).
  /// Throws when the outcome is unknown (offline, timeout, 5xx): the customer stays signed in.
  Future<AuthTokens?> refresh(String refreshToken);
}

/// [SessionRefresher] over HTTP. Uses its own [Dio] WITHOUT the auth interceptor, so a refresh can never loop.
class HttpSessionRefresher implements SessionRefresher {
  HttpSessionRefresher(this._dio, {this.path = 'auth/refresh'});
  final Dio _dio;
  final String path;

  @override
  Future<AuthTokens?> refresh(String refreshToken) async {
    try {
      final r = await _dio.post<Map<String, dynamic>>(path, data: {'refresh_token': refreshToken});
      final token = r.data?['token'];
      if (token is! String || token.isEmpty) return null;
      final next = r.data?['refresh_token'];
      return AuthTokens(accessToken: token, refreshToken: next is String && next.isNotEmpty ? next : refreshToken);
    } on DioException catch (e) {
      final s = e.response?.statusCode;
      if (s == 400 || s == 401 || s == 403) return null; // definitely rejected
      rethrow; // unknown: keep the session
    }
  }
}

/// Attaches `Authorization: Bearer <token>` from [TokenStore] and recovers from 401:
///  * another request already refreshed the session → retry once with the new token;
///  * a refresh token exists → ONE refresh for all concurrent 401s (single flight), then retry each request once;
///  * the server rejected the refresh, or there is no refresh token → clear the stored session and call
///    [onSessionExpired]; the app falls back to guest browsing (it never blocks the catalogue behind a login).
/// A refresh that fails for an unknown reason (offline) keeps the session and passes the 401 on.
class AuthInterceptor extends Interceptor {
  AuthInterceptor({required this._tokens, required this._dio, this._refresher, this._onSessionExpired});

  /// `Options(extra: {AuthInterceptor.skipAuth: true})` for requests that must go without a token.
  static const skipAuth = 'kinan.skip_auth';

  /// `Options(extra: {AuthInterceptor.authIsCredentialCheck: true})`: a 401 here means "wrong password / sign in
  /// again to confirm" (e.g. account deletion), NOT an expired session: no refresh, no sign-out.
  static const authIsCredentialCheck = 'kinan.auth_is_credential_check';
  static const _retried = 'kinan.auth_retried';
  static const _sentToken = 'kinan.sent_token';

  final TokenStore _tokens;
  final Dio Function() _dio;
  final SessionRefresher? _refresher;
  final void Function()? _onSessionExpired;
  Future<_Refresh>? _inflight;

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    options.extra.remove(_sentToken);
    // skipAuth requests keep whatever Authorization header the caller set (or none); all others always carry the
    // CURRENT stored token, so a retry after a refresh never re-sends a stale one.
    if (options.extra[skipAuth] != true) {
      options.headers.remove('Authorization');
      final t = await _tokens.read();
      if (t != null) {
        options.headers['Authorization'] = 'Bearer ${t.accessToken}';
        options.extra[_sentToken] = t.accessToken;
      }
    }
    handler.next(options);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final o = err.requestOptions;
    final sent = o.extra[_sentToken];
    if (err.response?.statusCode != 401 ||
        o.extra[skipAuth] == true ||
        o.extra[authIsCredentialCheck] == true ||
        o.extra[_retried] == true ||
        sent is! String) {
      return handler.next(err);
    }
    final current = await _tokens.read();
    _Refresh outcome;
    if (current != null && current.accessToken != sent) {
      outcome = _Refresh.ok(current); // refreshed (or signed in again) meanwhile
    } else {
      outcome = await _refreshOnce(current);
    }
    if (outcome.tokens == null) {
      if (outcome.rejected) {
        final now = await _tokens.read();
        if (now == null || now.accessToken == sent) {
          await _tokens.clear(); // never wipe a newer session from a concurrent sign-in
          _onSessionExpired?.call();
        }
      }
      return handler.next(err);
    }
    o.extra[_retried] = true;
    try {
      handler.resolve(await _dio().fetch<dynamic>(o));
    } on DioException catch (e) {
      handler.next(e);
    }
  }

  Future<_Refresh> _refreshOnce(AuthTokens? current) {
    final refreshToken = current?.refreshToken;
    if (refreshToken == null || _refresher == null) return Future.value(const _Refresh.rejected());
    return _inflight ??= () async {
      try {
        final fresh = await _refresher.refresh(refreshToken);
        if (fresh == null) return const _Refresh.rejected();
        await _tokens.write(fresh);
        return _Refresh.ok(fresh);
      } catch (_) {
        return const _Refresh.unknown();
      } finally {
        _inflight = null;
      }
    }();
  }
}

class _Refresh {
  const _Refresh.ok(AuthTokens this.tokens) : rejected = false;
  const _Refresh.rejected() : tokens = null, rejected = true;
  const _Refresh.unknown() : tokens = null, rejected = false;
  final AuthTokens? tokens;
  final bool rejected;
}
