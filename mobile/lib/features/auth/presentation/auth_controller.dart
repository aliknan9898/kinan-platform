// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:kinan_account/account_deletion.dart' show identityConfirmedProvider;

import '../../../core/di/providers.dart';
import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/storage/local_data_wiper.dart';
import '../auth_module.dart';
import '../domain/auth_failure.dart';
import '../domain/auth_repository.dart';
import '../domain/reauth_proof.dart';

final authControllerProvider = Provider<AuthController>(AuthController.new);

/// Screen-facing sign-in actions. Each successful sign-in moves the session to [AuthenticatedState]; the cart feature
/// reacts to that transition and merges the guest cart into the account. Failures are [AuthFailure]s.
class AuthController {
  AuthController(this._ref);
  final Ref _ref;

  AuthRepository get _repo => _ref.read(authRepositoryProvider);
  SessionController get _session => _ref.read(sessionProvider.notifier);

  /// App start: no token → guest (immediately). Token → the cached profile at once (works offline), then `GET me`.
  /// A 401 from `me` ends the session through the AuthInterceptor → [ExpiredState] (or guest without a profile).
  /// Offline keeps the cached session.
  Future<void> restore() async {
    final tokens = await _ref.read(tokenStoreProvider).read();
    if (tokens == null) return;
    final cached = await _ref.read(profileCacheProvider).read();
    if (cached != null) await _session.signedIn(cached);
    try {
      final me = await _repo.currentUser();
      if (await _ref.read(tokenStoreProvider).read() != null) await _session.signedIn(me);
    } on AuthFailure {
      // invalid session: already handled by the interceptor's expiry event; offline: keep the cached state
    }
  }

  Future<void> signInWithEmail(String email, String password) => _done(_repo.signInWithEmail(email: email, password: password));
  Future<void> register({required String email, required String password, required String name, String? code}) =>
      _done(_repo.register(email: email, password: password, name: name, code: code));
  Future<void> sendEmailCode(String email, String lang) => _repo.sendEmailCode(email: email, lang: lang);
  Future<void> startPhoneSignIn(String phone, String lang) => _repo.startPhoneSignIn(phone: phone, lang: lang);
  Future<void> verifyPhoneCode(String phone, String code, {String? name}) =>
      _done(_repo.verifyPhoneCode(phone: phone, code: code, name: name));
  Future<void> signInWithApple(String lang) => _done(_repo.signInWithApple(lang: lang));
  Future<void> signInWithGoogle(String lang) => _done(_repo.signInWithGoogle(lang: lang));

  /// The link back from the browser. For a guest it signs in; while someone is signed in it only confirms who they are
  /// (before deleting the account) and may not change accounts.
  Future<void> signInWithBrowserCode(String code, String verifier) async {
    final current = await _currentId();
    if (current == null) return _done(_repo.signInWithBrowserCode(code: code, verifier: verifier));
    await _repo.reauthenticate(
      BrowserCodeProof(code: code, verifier: verifier),
      expectedUserId: current,
      lang: _ref.read(appLanguageProvider),
    );
    _ref.read(identityConfirmedProvider.notifier).confirmed();
  }

  /// Also right after the link itself started the app, while [restore] is still running.
  Future<String?> _currentId() async {
    if (_ref.read(sessionProvider) case AuthenticatedState(:final user)) return user.id;
    if (await _ref.read(tokenStoreProvider).read() == null) return null;
    return (await _ref.read(profileCacheProvider).read())?.id;
  }

  /// Stops pushes to this phone, ends the session on the server (both best effort), wipes every piece of local
  /// personal data, returns to guest. The push token is removed first: it needs the session that is about to end.
  Future<void> signOut() async {
    try {
      await _ref.read(pushTokenRegistryProvider).unregister();
    } catch (_) {}
    await _repo.signOutRemote();
    await wipeLocalData(_ref.read(localDataErasersProvider));
    _session.becameGuest();
  }

  Future<void> _done(Future<SessionUser> signIn) async => _session.signedIn(await signIn);
}
