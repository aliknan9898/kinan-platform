// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_account/account_deletion.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/customer_auth_repository_impl.dart';
import 'domain/customer_auth.dart';

/// Erasers other features add for what they keep on the phone. Wired in `lib/composition.dart`.
final featureErasersProvider = Provider<List<LocalDataEraser>>((ref) => const []);

final customerAuthRepositoryProvider = Provider<CustomerAuthRepository>(
  (ref) => CustomerAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [...ref.watch(localDataErasersProvider), ...ref.watch(featureErasersProvider)],
  ),
);

/// The signed-in customer, or null (guest: everything but following, saving and the account's cart works).
/// Offline at start, the saved session is kept and the reels say that they could not load.
final customerProvider = AsyncNotifierProvider<CustomerController, SessionUser?>(CustomerController.new, retry: (_, _) => null);

class CustomerController extends AsyncNotifier<SessionUser?> {
  CustomerAuthRepository get _repo => ref.read(customerAuthRepositoryProvider);

  @override
  Future<SessionUser?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final u = await _repo.restore();
      if (u != null) await ref.read(sessionProvider.notifier).signedIn(u);
      return u;
    } on NotACustomer {
      return null;
    } on ApiException catch (e) {
      if (e.kind == ApiErrorKind.unauthorized) return null;
      rethrow;
    }
  }

  Future<void> _signedIn(Future<SessionUser> attempt) async {
    final u = await attempt;
    await ref.read(sessionProvider.notifier).signedIn(u);
    state = AsyncData(u);
  }

  Future<void> signIn(String email, String password) => _signedIn(_repo.signIn(email, password));

  /// The account signed in now, if any: a sign-in on top of it only confirms who they are and may not change accounts.
  Future<String?> _currentId() async {
    try {
      return (await future)?.id;
    } catch (_) {
      return null; // not known (offline)
    }
  }

  Future<void> signInWithBrowserCode(String code, String verifier) async {
    await _signedIn(_repo.signInWithBrowserCode(code, verifier, sameAs: await _currentId()));
    ref.read(identityConfirmedProvider.notifier).confirmed();
  }

  Future<void> signInWithApple(AppleCredential c) async =>
      _signedIn(_repo.signInWithApple(c, ref.read(appLanguageProvider), sameAs: await _currentId()));

  Future<void> signInWithPhoneCode(String phone, String code, String name) async =>
      _signedIn(_repo.signInWithPhoneCode(phone, code, name, ref.read(appLanguageProvider), sameAs: await _currentId()));

  Future<void> signOut() async {
    await _repo.signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}
