// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:app_links/app_links.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import 'site_links.dart';

/// Whose page the browser opens (`/auth/<name>`). Facebook and Apple are for the customer apps, and only where the server
/// says that they are set up.
enum SignInProvider { google, facebook, apple }

/// Sign-in in the phone's browser for the Kinan apps, on Android and iOS: the website's own sign-in
/// (`/auth/google?app=…`), handed back by a private-scheme link with a one-time code (src/googleAuth.js). The code is
/// useless without the PKCE verifier, which never leaves the app.
class BrowserSignInApp {
  const BrowserSignInApp({required this.app, required this.scheme});

  /// The server's name for this app (`APPS` in src/googleAuth.js).
  final String app;

  /// The link that ends the sign-in: `scheme://signin?code=…`.
  final String scheme;
}

final browserSignInAppProvider = Provider<BrowserSignInApp>((ref) => throw StateError('Override browserSignInAppProvider'));

/// Trades the one-time code and the verifier for a session (`POST /api/auth/google/handoff`).
final browserSignInCompleteProvider = Provider<Future<void> Function(String code, String verifier)>(
  (ref) => throw StateError('Override browserSignInCompleteProvider'),
);

/// Every link that opens the app, including the one that started it.
final signInLinksProvider = Provider<Stream<Uri>>((ref) => AppLinks().uriLinkStream);

/// Opens an https page outside the app. Answers false when no browser took the link.
final openExternalProvider = Provider<Future<bool> Function(Uri url)>(
  (ref) =>
      (url) async => url.scheme == 'https' && await launchUrl(url, mode: LaunchMode.externalApplication),
);

final pkceStoreProvider = Provider<PkceStore>((ref) => PkceStore(ref.watch(browserSignInAppProvider).app));

/// PKCE (RFC 7636): the verifier stays in the Keychain / Keystore for the 10 minutes a sign-in may take (the
/// phone may close the app while the browser is open); the server only ever sees its SHA-256. Taken once.
class PkceStore {
  PkceStore(String app, [FlutterSecureStorage? storage])
    : key = 'kinan_${app}_google_pkce',
      _storage = storage ?? const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device));

  final String key;
  final FlutterSecureStorage _storage;
  static const lifetime = Duration(minutes: 10);

  /// A new verifier; returns its S256 challenge.
  Future<String> start({DateTime? now}) async {
    final r = Random.secure();
    final verifier = base64Url.encode(List<int>.generate(32, (_) => r.nextInt(256))).replaceAll('=', '');
    await _storage.write(key: key, value: jsonEncode({'v': verifier, 'at': (now ?? DateTime.now()).millisecondsSinceEpoch}));
    return challengeFor(verifier);
  }

  static String challengeFor(String verifier) => base64Url.encode(sha256.convert(ascii.encode(verifier)).bytes).replaceAll('=', '');

  /// The verifier, if a sign-in started less than 10 minutes ago; it is removed either way.
  Future<String?> take({DateTime? now}) async {
    try {
      final raw = await _storage.read(key: key);
      await clear();
      if (raw == null) return null;
      final m = jsonDecode(raw) as Map<String, dynamic>;
      final at = DateTime.fromMillisecondsSinceEpoch(m['at'] as int);
      return (now ?? DateTime.now()).difference(at) <= lifetime ? m['v'] as String : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> clear() => _storage.delete(key: key);
}

sealed class BrowserSignInState {
  const BrowserSignInState();
}

class BrowserSignInIdle extends BrowserSignInState {
  const BrowserSignInIdle();
}

/// The browser is open; the app waits for the link back.
class BrowserSignInWaiting extends BrowserSignInState {
  const BrowserSignInWaiting();
}

/// [error] is the server's message (String, may be empty) or an exception.
class BrowserSignInFailed extends BrowserSignInState {
  const BrowserSignInFailed(this.error);
  final Object error;
}

/// Watched by each app's root from the first frame, so a link that reopens the app is not missed.
final browserSignInProvider = NotifierProvider<BrowserSignInController, BrowserSignInState>(BrowserSignInController.new);

class BrowserSignInController extends Notifier<BrowserSignInState> {
  static const expired = 'Sign-in link expired. Please try again.';

  @override
  BrowserSignInState build() {
    final sub = ref.watch(signInLinksProvider).listen(_onLink);
    ref.onDispose(sub.cancel);
    return const BrowserSignInIdle();
  }

  Future<void> start({SignInProvider provider = SignInProvider.google}) async {
    final challenge = await ref.read(pkceStoreProvider).start();
    final lang = ref.read(appLanguageProvider) == 'ar' ? 'ar' : 'en';
    final url = ref
        .read(siteOriginProvider)
        .resolve('/auth/${provider.name}')
        .replace(queryParameters: {'app': ref.read(browserSignInAppProvider).app, 'lang': lang, 'challenge': challenge});
    state = const BrowserSignInWaiting();
    if (!await ref.read(openExternalProvider)(url)) state = const BrowserSignInFailed('');
  }

  Future<void> _onLink(Uri link) async {
    if (link.scheme != ref.read(browserSignInAppProvider).scheme || link.host != 'signin') return;
    final error = link.queryParameters['login_error'];
    final code = link.queryParameters['code'];
    if (error != null && error.isNotEmpty) {
      await ref.read(pkceStoreProvider).clear();
      state = BrowserSignInFailed(error);
      return;
    }
    final verifier = await ref.read(pkceStoreProvider).take();
    if (code == null || code.isEmpty) {
      state = const BrowserSignInIdle(); // closed on the provider's page
      return;
    }
    if (verifier == null) {
      state = const BrowserSignInFailed(expired);
      return;
    }
    try {
      await ref.read(browserSignInCompleteProvider)(code, verifier);
      state = const BrowserSignInIdle();
    } catch (e) {
      state = BrowserSignInFailed(e);
    }
  }
}
