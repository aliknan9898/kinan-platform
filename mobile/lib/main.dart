// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';
import 'composition.dart';
import 'core/config/app_config.dart';
import 'core/di/providers.dart';
import 'features/auth/auth_module.dart';
import 'features/cart_checkout/presentation/cart_controller.dart';

/// Entry point for every flavor:
///   flutter run --flavor dev --dart-define-from-file=config/dev.json
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final AppConfig config;
  try {
    config = AppConfig.fromEnvironment();
  } on AppConfigException catch (e) {
    // A misbuilt binary must not start against the wrong backend.
    runApp(MisconfiguredApp(message: e.message));
    return;
  }
  final container = ProviderContainer(overrides: [appConfigProvider.overrideWithValue(config), ...compositionOverrides()]);
  // The cart listens for sign-in (guest-cart merge) from the first frame; the session restores in the background:
  // the app opens as guest immediately and never waits for the network.
  container.read(cartControllerProvider);
  container.read(authControllerProvider).restore();
  runApp(UncontrolledProviderScope(container: container, child: const KinanApp()));
}
