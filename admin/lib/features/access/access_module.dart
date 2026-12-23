// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_device/site_links.dart';

import '../../core/admin_links.dart';
import '../../core/admin_paths.dart';
import 'data/admin_auth_repository_impl.dart';
import 'data/google_sign_in_links.dart';
import 'domain/admin_account.dart';

export 'domain/admin_account.dart';

/// Language and theme are device display settings: they stay after sign-out.
const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

final adminAuthRepositoryProvider = Provider<AdminAuthRepository>(
  (ref) => AdminAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in team member, or null (signed out).
final adminAccountProvider = AsyncNotifierProvider<AdminAccountController, AdminAccount?>(AdminAccountController.new);

class AdminAccountController extends AsyncNotifier<AdminAccount?> {
  @override
  Future<AdminAccount?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(adminAuthRepositoryProvider).restore();
      if (a != null) await _opened(a);
      return a;
    } catch (_) {
      return null; // offline or expired
    }
  }

  Future<void> _opened(AdminAccount a) async {
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    // "Online" in the owner's Staff list (the owner's own presence is not tracked).
    if (!a.owner) unawaited(ref.read(apiClientProvider).post<dynamic>(AdminPaths.presence).then((_) {}, onError: (_) {}));
  }

  Future<void> signIn(String email, String password) async {
    final a = await ref.read(adminAuthRepositoryProvider).signIn(email, password);
    await _opened(a);
    state = AsyncData(a);
  }

  Future<void> signInWithGoogleCode(String code, String verifier) async {
    final a = await ref.read(adminAuthRepositoryProvider).signInWithGoogleCode(code, verifier);
    await _opened(a);
    state = AsyncData(a);
  }

  /// Fresh grants from the server (the owner may have changed them).
  Future<void> refresh() async {
    final a = await ref.read(adminAuthRepositoryProvider).restore();
    state = AsyncData(a);
  }

  Future<void> signOut() async {
    await ref.read(adminAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}

/// Overridden in tests.
final signInLinksProvider = Provider<SignInLinks>((ref) => ChannelSignInLinks());
final pkceStoreProvider = Provider<PkceStore>((ref) => PkceStore());

/// "Continue with Google" in the phone's browser (`/auth/google?app=admin_app`), handed back by a kinanadmin://signin
/// link with a one-time code (src/googleAuth.js). Only the owner's allowlisted Google addresses are accepted.
sealed class GoogleSignInState {
  const GoogleSignInState();
}

class GoogleIdle extends GoogleSignInState {
  const GoogleIdle();
}

class GoogleWaiting extends GoogleSignInState {
  const GoogleWaiting();
}

class GoogleFailed extends GoogleSignInState {
  const GoogleFailed(this.error);
  final Object error;
}

final googleSignInProvider = NotifierProvider<GoogleSignInController, GoogleSignInState>(GoogleSignInController.new);

class GoogleSignInController extends Notifier<GoogleSignInState> {
  static const expired = 'Sign-in link expired. Please try again.';

  @override
  GoogleSignInState build() {
    final links = ref.watch(signInLinksProvider);
    final sub = links.links.listen(_onLink);
    ref.onDispose(sub.cancel);
    Future.microtask(() async {
      final first = await links.initialLink();
      if (first != null) await _onLink(first);
    });
    return const GoogleIdle();
  }

  Future<void> start() async {
    final challenge = await ref.read(pkceStoreProvider).start();
    final lang = ref.read(appLanguageProvider) == 'ar' ? 'ar' : 'en';
    final url = ref
        .read(siteOriginProvider)
        .resolve('/auth/google')
        .replace(queryParameters: {'app': 'admin_app', 'lang': lang, 'challenge': challenge});
    state = const GoogleWaiting();
    if (!await ref.read(openExternalProvider)(url)) state = const GoogleFailed('');
  }

  Future<void> _onLink(Uri link) async {
    if (link.scheme != 'kinanadmin' || link.host != 'signin') return;
    final error = link.queryParameters['login_error'];
    final code = link.queryParameters['code'];
    if (error != null && error.isNotEmpty) {
      await ref.read(pkceStoreProvider).clear();
      state = GoogleFailed(error);
      return;
    }
    final verifier = await ref.read(pkceStoreProvider).take();
    if (code == null || code.isEmpty) {
      state = const GoogleIdle();
      return;
    }
    if (verifier == null) {
      state = const GoogleFailed(expired);
      return;
    }
    try {
      await ref.read(adminAccountProvider.notifier).signInWithGoogleCode(code, verifier);
      state = const GoogleIdle();
    } catch (e) {
      state = GoogleFailed(e);
    }
  }
}
