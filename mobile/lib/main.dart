// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';
import 'core/config/app_config.dart';
import 'core/di/providers.dart';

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
  runApp(ProviderScope(overrides: [appConfigProvider.overrideWithValue(config)], child: const KinanApp()));
}
