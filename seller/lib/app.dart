// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/launch/kinan_launch.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import 'core/seller_theme.dart';
import 'l10n/seller_localizations.dart';
import 'routing/seller_root.dart';

/// Root widget of Kinan Seller: Arabic (RTL), English, French, German, Italian and Spanish, light / dark, the shop's design system in Seller colours.
class SellerApp extends ConsumerWidget {
  const SellerApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(appConfigProvider);
    final language = ref.watch(appLanguageProvider);
    final rtl = language == 'ar';
    // The website writes dates with Western digits in Arabic too (12/12/2026, not ١٢/١٢/٢٠٢٦), like its prices.
    DateFormat.useNativeDigitsByDefaultFor('ar', false);
    final app = MaterialApp(
      onGenerateTitle: (c) => SellerLocalizations.of(c).appTitle,
      debugShowCheckedModeBanner: false,
      theme: SellerTheme.light(rtl: rtl),
      darkTheme: SellerTheme.dark(rtl: rtl),
      themeMode: ref.watch(themeModeProvider),
      locale: Locale(language),
      // The shop's shared widgets (errors, empty states) read AppLocalizations; the seller screens read their own.
      localizationsDelegates: const [...SellerLocalizations.localizationsDelegates, AppLocalizations.delegate],
      supportedLocales: SellerLocalizations.supportedLocales,
      home: const SellerRoot(),
      builder: (context, child) {
        final t = AppLocalizations.of(context);
        return Stack(
          children: [
            ?child,
            if (ref.watch(launchMotionProvider) != LaunchMotion.none)
              Positioned.fill(
                child: KinanLaunch(
                  brand: LaunchBrand.seller,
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
