// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/launch/kinan_launch.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import 'core/reels_theme.dart';
import 'l10n/reels_localizations.dart';
import 'routing/reels_root.dart';

/// Root widget of KINAN Reels: Arabic (RTL), English, French, German, Italian and Spanish, light first (dark only when chosen in Settings).
class ReelsApp extends ConsumerWidget {
  const ReelsApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(appConfigProvider);
    final language = ref.watch(appLanguageProvider);
    final rtl = language == 'ar';
    // Western digits in Arabic dates too, like the website's prices.
    DateFormat.useNativeDigitsByDefaultFor('ar', false);
    final app = MaterialApp(
      onGenerateTitle: (c) => ReelsLocalizations.of(c).appTitle,
      debugShowCheckedModeBanner: false,
      theme: ReelsTheme.light(rtl: rtl),
      darkTheme: ReelsTheme.dark(rtl: rtl),
      themeMode: ref.watch(themeModeProvider),
      locale: Locale(language),
      // The shared widgets (errors, empty states) read AppLocalizations; the Reels screens read their own.
      localizationsDelegates: const [
        ...ReelsLocalizations.localizationsDelegates,
        AppLocalizations.delegate,
        AccountLocalizations.delegate,
      ],
      supportedLocales: ReelsLocalizations.supportedLocales,
      home: const ReelsRoot(),
      builder: (context, child) {
        final t = AppLocalizations.of(context);
        return Stack(
          children: [
            ?child,
            if (ref.watch(launchMotionProvider) != LaunchMotion.none)
              Positioned.fill(
                child: KinanLaunch(
                  brand: LaunchBrand.reels,
                  texts: (morning: t.launchGoodMorning, afternoon: t.launchGoodAfternoon, evening: t.launchGoodEvening, wait: t.launchWait),
                ),
              ),
          ],
        );
      },
    );
    if (config.isProd) return app;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Banner(message: config.flavor.name.toUpperCase(), location: BannerLocation.topEnd, child: app),
    );
  }
}
