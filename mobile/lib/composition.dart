// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'core/preferences/app_preferences.dart';
import 'core/storage/local_data_eraser.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;

import 'core/deep_link/deep_link_providers.dart';
import 'core/di/providers.dart';
import 'core/push/push_providers.dart';
import 'core/session/auth_state.dart';
import 'core/session/session_controller.dart';
import 'core/ui/shell_tab.dart';
import 'features/auth/auth_module.dart';
import 'features/cart_checkout/cart_module.dart';

/// App-level wiring that crosses features. Used by main() and by tests that want the real wiring.
List<Override> compositionOverrides() => [
  // Session token first (nothing can be sent as the customer afterwards), then every feature's own data.
  localDataErasersProvider.overrideWith(
    (ref) => [
      ...coreLocalDataErasers(ref),
      ...cartLocalDataErasers(ref),
      ...authLocalDataErasers(ref),
      CallbackEraser('recentSearches', ref.read(recentSearchProvider.notifier).clear),
    ],
  ),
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
  if (listenToLinks) {
    links = c.read(appLinkSourceProvider).links.listen((uri) => navigator.open(parser.parseUri(uri)), onError: (Object _) {});
  }
  if (push != null) await push.start();
  return () {
    session.close();
    unawaited(links?.cancel());
  };
}
