// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/di/providers.dart';

/// Root widget. Phase 1 shell only: screens arrive in Phase 2. Guest browsing is the default — no screen may require
/// sign-in except checkout, orders, returns and account (App Store Guideline 5.1.1).
class KinanApp extends ConsumerWidget {
  const KinanApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(appConfigProvider);
    final app = MaterialApp(
      title: 'KINAN',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF0F766E), useMaterial3: true),
      home: const Scaffold(body: Center(child: Text('KINAN'))),
    );
    if (config.isProd) return app;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Banner(message: config.flavor.name.toUpperCase(), location: BannerLocation.topEnd, child: app),
    );
  }
}

/// Shown instead of the app when the build's environment is missing or inconsistent.
class MisconfiguredApp extends StatelessWidget {
  const MisconfiguredApp({super.key, required this.message});
  final String message;

  @override
  Widget build(BuildContext context) => MaterialApp(
    home: Scaffold(
      body: SafeArea(
        child: Padding(padding: const EdgeInsets.all(24), child: Text('Build configuration error:\n$message')),
      ),
    ),
  );
}
