// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_device/site_links.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';

import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/google_sign_in_links.dart';
import 'data/seller_auth_repository_impl.dart';
import 'domain/seller_account.dart';

const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

final sellerAuthRepositoryProvider = Provider<SellerAuthRepository>(
  (ref) => SellerAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    api: ref.watch(kinanApiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      // Language and theme are device display settings: seller.html keeps them in localStorage after logout.
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in seller account, or null (signed out). Starts by restoring the stored session.
final sellerAccountProvider = AsyncNotifierProvider<SellerAccountController, SellerAccount?>(SellerAccountController.new);

class SellerAccountController extends AsyncNotifier<SellerAccount?> {
  @override
  Future<SellerAccount?> build() async {
    // The server ending the session (401) signs the seller out here too.
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(sellerAuthRepositoryProvider).restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } catch (_) {
      return null; // offline or expired: show the sign-in screen
    }
  }

  /// Throws the repository's errors (wrong password, [NotASellerAccount]) for the form to show.
  Future<void> signIn(String email, String password) async {
    final a = await ref.read(sellerAuthRepositoryProvider).signIn(email, password);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signInWithGoogleCode(String code, String verifier) async {
    final a = await ref.read(sellerAuthRepositoryProvider).signInWithGoogleCode(code, verifier);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> changePassword({required String current, required String password}) async {
    await ref.read(sellerAuthRepositoryProvider).changePassword(current: current, password: password);
    final a = state.value;
    if (a != null) state = AsyncData(SellerAccount(user: a.user, isSeller: true));
    ref.invalidate(sellerShopProvider);
  }

  Future<void> signOut() async {
    await ref.read(sellerAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}

/// The seller's shop (status, terms). Re-read after accepting the terms or pulling to refresh.
final sellerShopProvider = FutureProvider.autoDispose<SellerShop>((ref) => ref.watch(sellerAuthRepositoryProvider).shop());

/// Overridden in tests.
final signInLinksProvider = Provider<SignInLinks>((ref) => ChannelSignInLinks());
final pkceStoreProvider = Provider<PkceStore>((ref) => PkceStore());

/// Opens Google's sign-in page in the phone's browser. Overridden in tests. False when no browser took the link.
final openExternalProvider = Provider<Future<bool> Function(Uri url)>(
  (ref) =>
      (url) async => url.scheme == 'https' && await launchUrl(url, mode: LaunchMode.externalApplication),
);

/// "Continue with Google": the website's Google sign-in in the phone's browser (`/auth/google?app=seller_app`), handed
/// back to the app by a kinanseller://signin link with a one-time code (src/googleAuth.js). The server signs existing
/// sellers and the owner in; new shops are still opened on the website. Watched by the root from the start, so a link
/// that reopens the app is not missed.
sealed class GoogleSignInState {
  const GoogleSignInState();
}

class GoogleIdle extends GoogleSignInState {
  const GoogleIdle();
}

/// The browser is open; the app waits for the link back.
class GoogleWaiting extends GoogleSignInState {
  const GoogleWaiting();
}

/// [error] is the server's message (String), [NotASellerAccount] or another exception.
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
        .replace(queryParameters: {'app': 'seller_app', 'lang': lang, 'challenge': challenge});
    state = const GoogleWaiting();
    if (!await ref.read(openExternalProvider)(url)) state = const GoogleFailed('');
  }

  Uri? _lastCallback;

  Future<void> _onLink(Uri link) async {
    if (link.scheme != 'kinanseller' || link.host != 'signin') return;
    if (_lastCallback == link) return;
    _lastCallback = link;
    final error = link.queryParameters['login_error'];
    final code = link.queryParameters['code'];
    if (error != null && error.isNotEmpty) {
      await ref.read(pkceStoreProvider).clear();
      state = GoogleFailed(error);
      return;
    }
    final verifier = await ref.read(pkceStoreProvider).take();
    if (code == null || code.isEmpty) {
      state = const GoogleIdle(); // closed on Google's page
      return;
    }
    if (verifier == null) {
      state = const GoogleFailed(expired);
      return;
    }
    try {
      await ref.read(sellerAccountProvider.notifier).signInWithGoogleCode(code, verifier);
      state = const GoogleIdle();
    } catch (e) {
      state = GoogleFailed(e);
    }
  }
}
