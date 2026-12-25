// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'core/preferences/app_preferences.dart';
import 'core/storage/local_data_eraser.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:kinan_account/sign_in_options.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_device/browser_sign_in.dart';

import 'core/deep_link/deep_link_providers.dart';
import 'core/di/providers.dart';
import 'core/push/push_providers.dart';
import 'core/session/auth_state.dart';
import 'core/session/session_controller.dart';
import 'core/ui/shell_tab.dart';
import 'features/auth/auth_module.dart';
import 'features/cart_checkout/cart_module.dart';
import 'features/catalog/catalog_module.dart';

/// App-level wiring that crosses features. Used by main() and by tests that want the real wiring.
List<Override> compositionOverrides() => [
  // Session token first (nothing can be sent as the customer afterwards), then every feature's own data.
  localDataErasersProvider.overrideWith(
    (ref) => [
      ...coreLocalDataErasers(ref),
      ...cartLocalDataErasers(ref),
      ...authLocalDataErasers(ref),
      CallbackEraser('recentSearches', ref.read(recentSearchProvider.notifier).clear),
      CallbackEraser('aiConsent', ref.read(aiConsentProvider.notifier).clear),
    ],
  ),
  // Sign-in in the phone's browser, ended by a kinanshop://signin link.
  customerAppProvider.overrideWithValue('shop_app'),
  browserSignInAppProvider.overrideWithValue(const BrowserSignInApp(app: 'shop_app', scheme: 'kinanshop')),
  signInLinksProvider.overrideWith((ref) => ref.watch(appLinkSourceProvider).links),
  browserSignInCompleteProvider.overrideWith((ref) => ref.read(authControllerProvider).signInWithBrowserCode),
  // The opening animation waits (briefly) for the home page's departments and campaign.
  launchReadyProvider.overrideWith((ref) => ref.read(storeConfigProvider.future)),
  // Tab-bar and top-bar cart badge.
  cartCountProvider.overrideWith((ref) => ref.watch(cartControllerProvider.select((c) => c.itemCount))),
];

/// Starts the app-wide effects that cross features. Returns a function that stops them (tests).
///  * Universal Links / App Links → allowlisted [AppRoute]s → navigator;
///  * notification taps (cold start, background, foreground banner) → same navigator;
///  * sign-in → push permission + device registration, and any link that was waiting for the sign-in opens;
///  * sign-out / expiry → a waiting link is dropped.
Future<void Function()> startAppServices(ProviderContainer c, {bool listenToLinks = true}) async {
  final navigator = c.read(deepLinkNavigatorProvider);
  final parser = c.read(deepLinkParserProvider);
  final push = c.read(pushNotificationServiceProvider);
  final session = c.listen<AuthState>(sessionProvider, (prev, next) {
    if (next is AuthenticatedState && prev is! AuthenticatedState) {
      navigator.onSignedIn();
      if (push != null && c.read(pushChoiceProvider)) unawaited(push.enable());
    } else if (next is! AuthenticatedState && prev is AuthenticatedState) {
      navigator.onSignedOut();
    }
  });
  StreamSubscription<Uri>? links;
  ProviderSubscription<BrowserSignInState>? browser;
  if (listenToLinks) {
    browser = c.listen(browserSignInProvider, (_, _) {}); // from the start: the link back may be what opens the app
    links = c.read(appLinkSourceProvider).links.listen((uri) => navigator.open(parser.parseUri(uri)), onError: (Object _) {});
  }
  if (push != null) await push.start();
  return () {
    session.close();
    browser?.close();
    unawaited(links?.cancel());
  };
}
