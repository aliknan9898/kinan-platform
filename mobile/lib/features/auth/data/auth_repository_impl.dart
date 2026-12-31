// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/error/api_exception.dart';
import '../../../core/session/auth_state.dart';
import '../../../core/storage/token_store.dart';
import '../domain/auth_failure.dart';
import '../domain/auth_repository.dart';
import '../domain/reauth_proof.dart';
import 'auth_remote_data_source.dart';
import 'social/apple_sign_in_service.dart';
import 'social/google_sign_in_service.dart';

class AuthRepositoryImpl implements AuthRepository {
  AuthRepositoryImpl({required this._remote, required this._tokens, required this._apple, required this._google});

  final AuthRemoteDataSource _remote;
  final TokenStore _tokens;
  final AppleSignInService _apple;
  final GoogleSignInService _google;

  @override
  Future<SessionUser> signInWithEmail({required String email, required String password}) =>
      _guard(() async => _store(await _remote.login(email.trim(), password)));

  @override
  Future<SessionUser> register({required String email, required String password, required String name, String? code}) => _guard(() async {
    await _remote.register(email: email.trim(), password: password, name: name.trim(), code: code?.trim());
    return _store(await _remote.login(email.trim(), password));
  });

  @override
  Future<void> sendEmailCode({required String email, required String lang}) => _guard(() => _remote.emailCode(email.trim(), lang));

  @override
  Future<void> startPhoneSignIn({required String phone, required String lang}) => _guard(() => _remote.phoneStart(phone.trim(), lang));

  @override
  Future<SessionUser> verifyPhoneCode({required String phone, required String code, String? name}) =>
      _guard(() async => _store(await _remote.phoneVerify(phone.trim(), code.trim(), name)));

  @override
  Future<SessionUser> signInWithApple({required String lang}) => _guard(() async => _store(await _appleSession(lang)));

  @override
  Future<SessionUser> signInWithGoogle({required String lang}) => _guard(() async => _store(await _googleSession(lang)));

  @override
  Future<SessionUser> signInWithBrowserCode({required String code, required String verifier}) =>
      _guard(() async => _store(await _remote.browserHandoff(code, verifier)));

  @override
  Future<bool> appleAvailable() => _apple.isAvailable();

  @override
  Future<SessionUser> currentUser() => _guard(_remote.me);

  @override
  Future<void> reauthenticate(ReauthProof proof, {required String expectedUserId, required String lang}) => _guard(() async {
    final SessionPayload fresh;
    switch (proof) {
      case PasswordProof() || FreshSessionProof():
        return; // checked by the backend inside the protected request
      case AppleProof():
        fresh = await _appleSession(lang);
      case GoogleProof():
        fresh = await _googleSession(lang);
      case BrowserCodeProof(:final code, :final verifier):
        fresh = await _remote.browserHandoff(code, verifier);
      case PhoneCodeProof(:final phone, :final code):
        fresh = await _remote.phoneVerify(phone.trim(), code.trim(), null);
    }
    if (fresh.user.id != expectedUserId) {
      // Never let a re-auth with ANOTHER account stand in for this one (it would delete the wrong account or leave
      // this phone signed in to a stranger's session). The stray session is closed; the current one is untouched.
      try {
        await _remote.logoutToken(fresh.token);
      } catch (_) {}
      throw const AuthFailure(AuthFailureKind.accountMismatch);
    }
    final old = await _tokens.read();
    await _tokens.write(AuthTokens(accessToken: fresh.token));
    if (old != null && old.accessToken != fresh.token) {
      try {
        await _remote.logoutToken(old.accessToken); // the older session is no longer needed
      } catch (_) {}
    }
  });

  @override
  Future<void> signOutRemote() async {
    try {
      await _remote.logoutCurrent();
    } catch (_) {
      // offline / already ended: the local wipe still signs the phone out
    }
  }

  @override
  Future<void> signOutProviders() => _google.signOut();

  Future<SessionPayload> _appleSession(String lang) async {
    final c = await _apple.signIn();
    return _remote.apple(
      identityToken: c.identityToken,
      rawNonce: c.rawNonce,
      authorizationCode: c.authorizationCode,
      name: c.name,
      lang: lang,
    );
  }

  Future<SessionPayload> _googleSession(String lang) async => _remote.google(await _google.idToken(), lang);

  Future<SessionUser> _store(SessionPayload p) async {
    await _tokens.write(AuthTokens(accessToken: p.token));
    return p.user;
  }

  Future<T> _guard<T>(Future<T> Function() body) async {
    try {
      return await body();
    } on AuthFailure {
      rethrow;
    } on ApiException catch (e) {
      throw AuthFailure(switch (e.kind) {
        _ when e.code == 'email_code_required' => AuthFailureKind.emailCodeRequired,
        ApiErrorKind.unauthorized ||
        ApiErrorKind.validation ||
        ApiErrorKind.forbidden ||
        ApiErrorKind.conflict => AuthFailureKind.invalidCredentials,
        ApiErrorKind.rateLimited => AuthFailureKind.rateLimited,
        ApiErrorKind.network || ApiErrorKind.timeout => AuthFailureKind.network,
        ApiErrorKind.cancelled => AuthFailureKind.cancelled,
        ApiErrorKind.server when e.statusCode == 503 => AuthFailureKind.notAvailable,
        _ => AuthFailureKind.server,
      }, e.message);
    } on FormatException {
      throw const AuthFailure(AuthFailureKind.server);
    }
  }
}
