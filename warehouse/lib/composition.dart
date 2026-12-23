// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/storage/local_data_eraser.dart';
import 'package:kinan_device/browser_sign_in.dart';

import 'features/access/access_module.dart';
import 'features/operations/operations_module.dart';

/// Cross-feature wiring: the browser sign-in ends in this app's session, and everything a feature keeps on the phone
/// is erased on sign-out.
final warehouseOverrides = [
  browserSignInAppProvider.overrideWithValue(const BrowserSignInApp(app: 'warehouse_app', scheme: 'kinanwarehouse')),
  browserSignInCompleteProvider.overrideWith((ref) => ref.read(warehouseAccountProvider.notifier).signInWithGoogleCode),
  featureErasersProvider.overrideWith(
    (ref) => [
      CallbackEraser('google_pkce', () => ref.read(pkceStoreProvider).clear()),
      CallbackEraser('inspection_photo', () => ref.read(photoSourceProvider).forget()),
    ],
  ),
];
