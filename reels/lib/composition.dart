// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_account/sign_in_options.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_device/browser_sign_in.dart';

import 'features/access/access_module.dart';
import 'features/feed/feed_module.dart';

/// Cross-feature wiring: the browser sign-in ends in this app's session, and what Reels keeps on the phone is erased on
/// sign-out (interests and history of the person, their cart; the account keeps its own copies).
final reelsOverrides = [
  appleBundleIdProvider.overrideWithValue('shop.kinan.reels'),
  customerAppProvider.overrideWithValue('reels_app'),
  browserSignInAppProvider.overrideWithValue(const BrowserSignInApp(app: 'reels_app', scheme: 'kinanreels')),
  browserSignInCompleteProvider.overrideWith((ref) => ref.read(customerProvider.notifier).signInWithBrowserCode),
  featureErasersProvider.overrideWith(
    (ref) => [
      CallbackEraser('google_pkce', () => ref.read(pkceStoreProvider).clear()),
      CallbackEraser('reels', () => ref.read(reelsStoreProvider).erase()),
    ],
  ),
];
