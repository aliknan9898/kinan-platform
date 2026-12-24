// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:material_ui/material_ui.dart';

import 'package:kinan_device/token_store.dart';
import 'package:kinan_device/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_device/app_preferences.dart';

import 'app.dart';
import 'composition.dart';
import 'l10n/warehouse_localizations.dart';

/// Entry point for every flavor:
///   flutter run --flavor dev --dart-define-from-file=config/dev.json
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final AppConfig config;
  try {
    config = AppConfig.fromEnvironment();
  } on AppConfigException {
    // A misbuilt binary must not start against the wrong backend.
    runApp(
      MaterialApp(
        localizationsDelegates: WarehouseLocalizations.localizationsDelegates,
        supportedLocales: WarehouseLocalizations.supportedLocales,
        home: Scaffold(
          body: SafeArea(
            child: Padding(
              padding: const EdgeInsetsDirectional.all(24),
              child: Builder(builder: (context) => Text(WarehouseLocalizations.of(context).configError)),
            ),
          ),
        ),
      ),
    );
    return;
  }
  // Theme and language chosen earlier, read before the first frame (no flash of the wrong theme or direction).
  final preferences = SharedPreferencesStore();
  final saved = await SavedPreferences.load(preferences);
  final motion = await LaunchMotion.next(preferences, DateTime.now());
  final container = ProviderContainer(
    overrides: [
      appConfigProvider.overrideWithValue(config),
      tokenStoreProvider.overrideWithValue(SecureTokenStore()),
      profileCacheProvider.overrideWithValue(SecureProfileCache()),
      preferencesStoreProvider.overrideWithValue(preferences),
      savedPreferencesProvider.overrideWithValue(saved),
      launchMotionProvider.overrideWithValue(motion),
      ...warehouseOverrides,
    ],
  );
  runApp(UncontrolledProviderScope(container: container, child: const WarehouseApp()));
}
