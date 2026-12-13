// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_native_splash/flutter_native_splash.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';
import 'composition.dart';
import 'core/config/app_config.dart';
import 'core/di/providers.dart';
import 'core/push/push_config.dart';
import 'core/push/push_messaging.dart';
import 'core/push/push_providers.dart';
import 'features/auth/auth_module.dart';
import 'features/cart_checkout/presentation/cart_controller.dart';
import 'features/rma_returns/data/rma_media_picker.dart';

/// Entry point for every flavor:
///   flutter run --flavor dev --dart-define-from-file=config/dev.json
Future<void> main() async {
  final binding = WidgetsFlutterBinding.ensureInitialized();
  // The native launch screen stays until the first Flutter frame is ready (no white flash between the two).
  FlutterNativeSplash.preserve(widgetsBinding: binding);
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final AppConfig config;
  try {
    config = AppConfig.fromEnvironment();
  } on AppConfigException catch (e) {
    // A misbuilt binary must not start against the wrong backend.
    FlutterNativeSplash.remove();
    runApp(MisconfiguredApp(message: e.message));
    return;
  }
  enableAndroidPhotoPicker(); // RMA photos: system Photo Picker, no storage / media permission
  PushMessaging? messaging;
  try {
    messaging = await FirebasePushMessaging.initialize(PushConfig.fromEnvironment(), platform: devicePlatformName());
  } catch (_) {
    messaging = null; // push is optional: the shop works without it
  }
  final container = ProviderContainer(
    overrides: [appConfigProvider.overrideWithValue(config), pushMessagingProvider.overrideWithValue(messaging), ...compositionOverrides()],
  );
  // The cart listens for sign-in (guest-cart merge) from the first frame; the session restores in the background:
  // the app opens as guest immediately and never waits for the network.
  container.read(cartControllerProvider);
  await startAppServices(container);
  unawaited(container.read(authControllerProvider).restore());
  runApp(UncontrolledProviderScope(container: container, child: const KinanApp()));
  FlutterNativeSplash.remove();
}
