// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_account/account_deletion.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'package:kinan_device/browser_sign_in.dart' as device;
import 'package:kinan_device/site_links.dart';

import '../../core/ship_links.dart';
import 'data/google_sign_in_links.dart';
import 'data/staff_auth_repository_impl.dart';
import 'domain/staff_account.dart';

/// Language and theme are device display settings: they stay after sign-out, as on the website.
const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

/// Erasers other features add for what they keep on the phone (saved bookings). Wired in `lib/composition.dart`.
final featureErasersProvider = Provider<List<LocalDataEraser>>((ref) => const []);

final staffAuthRepositoryProvider = Provider<StaffAuthRepository>(
  (ref) => StaffAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      ...ref.watch(featureErasersProvider),
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in account, or null. Kinan Ship works signed out too once it opens to everyone; while it is a staff
/// preview the server answers 404 until a staff account signs in.
final staffAccountProvider = AsyncNotifierProvider<StaffAccountController, StaffAccount?>(StaffAccountController.new);

class StaffAccountController extends AsyncNotifier<StaffAccount?> {
  @override
  Future<StaffAccount?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(staffAuthRepositoryProvider).restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } catch (_) {
      return null; // offline or expired
    }
  }

  Future<void> signIn(String email, String password) async {
    final a = await ref.read(staffAuthRepositoryProvider).signIn(email, password);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  /// The account signed in now, if any: a sign-in on top of it only confirms who they are and may not change accounts.
  Future<String?> _currentId() async {
    try {
      return (await future)?.user.id;
    } catch (_) {
      return null; // not known (offline)
    }
  }

  Future<void> signInWithBrowserCode(String code, String verifier) async {
    final a = await ref.read(staffAuthRepositoryProvider).signInWithBrowserCode(code, verifier, sameAs: await _currentId());
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
    ref.read(identityConfirmedProvider.notifier).confirmed();
  }

  Future<void> signInWithApple(AppleCredential credential) async {
    final a = await ref
        .read(staffAuthRepositoryProvider)
        .signInWithApple(credential, ref.read(appLanguageProvider), sameAs: await _currentId());
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signInWithPhoneCode(String phone, String code, String name) async {
    final a = await ref
        .read(staffAuthRepositoryProvider)
        .signInWithPhoneCode(phone, code, name, ref.read(appLanguageProvider), sameAs: await _currentId());
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signOut() async {
    await ref.read(staffAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}

/// Overridden in tests.
final signInLinksProvider = Provider<SignInLinks>((ref) => DeviceSignInLinks(ref.watch(device.signInLinksProvider)));
final pkceStoreProvider = Provider<PkceStore>((ref) => PkceStore());

/// The website's Google, Facebook or Apple sign-in in the phone's browser (`/auth/google?app=ship`), handed back
/// to the app by a kinanship://signin link with a one-time code (src/googleAuth.js). Watched by the root from the
/// start, so a link that reopens the app is not missed.
sealed class BrowserSignInState {
  const BrowserSignInState();
}

class BrowserIdle extends BrowserSignInState {
  const BrowserIdle();
}

/// The browser is open; the app waits for the link back.
class BrowserWaiting extends BrowserSignInState {
  const BrowserWaiting();
}

/// [error] is the server's message (String) or an exception.
class BrowserFailed extends BrowserSignInState {
  const BrowserFailed(this.error);
  final Object error;
}

final browserSignInProvider = NotifierProvider<BrowserSignInController, BrowserSignInState>(BrowserSignInController.new);

class BrowserSignInController extends Notifier<BrowserSignInState> {
  static const expired = 'Sign-in link expired. Please try again.';

  @override
  BrowserSignInState build() {
    final sub = ref.watch(signInLinksProvider).links.listen(_onLink);
    ref.onDispose(sub.cancel);
    return const BrowserIdle();
  }

  Future<void> start({device.SignInProvider provider = device.SignInProvider.google}) async {
    final challenge = await ref.read(pkceStoreProvider).start();
    final lang = ref.read(appLanguageProvider) == 'ar' ? 'ar' : 'en';
    final url = ref
        .read(siteOriginProvider)
        .resolve('/auth/${provider.name}')
        .replace(queryParameters: {'app': 'ship', 'lang': lang, 'challenge': challenge});
    state = const BrowserWaiting();
    if (!await ref.read(openExternalProvider)(url)) state = const BrowserFailed('');
  }

  Future<void> _onLink(Uri link) async {
    if (link.scheme != 'kinanship' || link.host != 'signin') return;
    final error = link.queryParameters['login_error'];
    final code = link.queryParameters['code'];
    if (error != null && error.isNotEmpty) {
      await ref.read(pkceStoreProvider).clear();
      state = BrowserFailed(error);
      return;
    }
    final verifier = await ref.read(pkceStoreProvider).take();
    if (code == null || code.isEmpty) {
      state = const BrowserIdle(); // closed on the provider's page
      return;
    }
    if (verifier == null) {
      state = const BrowserFailed(expired);
      return;
    }
    try {
      await ref.read(staffAccountProvider.notifier).signInWithBrowserCode(code, verifier);
      state = const BrowserIdle();
    } catch (e) {
      state = BrowserFailed(e);
    }
  }
}
