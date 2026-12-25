// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_native_splash/flutter_native_splash.dart';
import 'package:material_ui/material_ui.dart';

import 'package:kinan_device/token_store.dart';
import 'package:kinan_device/profile_cache.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/session/session_controller.dart';

import 'app.dart';
import 'composition.dart';
import 'core/config/app_config.dart';
import 'core/di/providers.dart';
import 'core/preferences/app_preferences.dart';
import 'core/push/push_config.dart';
import 'core/push/push_token_registry.dart';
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
  // Theme, language and delivery country chosen earlier (same keys as the website): read before the first frame so the
  // app never flashes the wrong theme or direction.
  final preferences = SharedPreferencesStore();
  final saved = await SavedPreferences.load(preferences).catchError((Object _) => const SavedPreferences());
  final motion = await LaunchMotion.next(preferences, DateTime.now());
  final container = ProviderContainer(
    overrides: [
      appConfigProvider.overrideWithValue(config),
      tokenStoreProvider.overrideWithValue(SecureTokenStore()),
      profileCacheProvider.overrideWithValue(SecureProfileCache()),
      pushMessagingProvider.overrideWithValue(messaging),
      pushTokenRegistryProvider.overrideWith((ref) => ref.watch(pushNotificationServiceProvider) ?? const NoopPushTokenRegistry()),
      preferencesStoreProvider.overrideWithValue(preferences),
      savedPreferencesProvider.overrideWithValue(saved),
      launchMotionProvider.overrideWithValue(motion),
      ...compositionOverrides(),
    ],
  );
  // The cart listens for sign-in (guest-cart merge) from the first frame; the session restores in the background:
  // the app opens as guest immediately and never waits for the network.
  container.read(cartControllerProvider);
  await startAppServices(container);
  unawaited(container.read(authControllerProvider).restore());
  runApp(UncontrolledProviderScope(container: container, child: const KinanApp()));
  FlutterNativeSplash.remove();
}
