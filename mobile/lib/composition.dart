// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/misc.dart' show Override;

import 'core/di/providers.dart';
import 'features/auth/auth_module.dart';
import 'features/cart_checkout/cart_module.dart';

/// App-level wiring that crosses features. Used by main() and by tests that want the real wiring.
List<Override> compositionOverrides() => [
  // Session token first (nothing can be sent as the customer afterwards), then every feature's own data.
  localDataErasersProvider.overrideWith(
    (ref) => [...coreLocalDataErasers(ref), ...cartLocalDataErasers(ref), ...authLocalDataErasers(ref)],
  ),
];
