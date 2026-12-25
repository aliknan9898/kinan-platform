// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_account/l10n/account_localizations.dart';
import 'package:kinan_core/core/launch/kinan_launch.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:material_ui/material_ui.dart';

import 'core/deep_link/deep_link_providers.dart';
import 'core/di/providers.dart';
import 'core/push/push_notification_service.dart';
import 'core/push/push_providers.dart';
import 'core/preferences/app_preferences.dart';
import 'core/theme/app_colors.dart';
import 'core/theme/app_theme.dart';
import 'core/ui/shell_tab.dart';
import 'features/onboarding/presentation/onboarding_screen.dart';
import 'l10n/app_localizations.dart';
import 'routing/app_routes.dart';
import 'routing/app_shell.dart';

/// Root widget. Guest browsing is the default — no screen may require sign-in except checkout, orders, returns and
/// account (App Store Guideline 5.1.1). English + Arabic (RTL) from the first screen.
class KinanApp extends ConsumerStatefulWidget {
  const KinanApp({super.key});

  @override
  ConsumerState<KinanApp> createState() => _KinanAppState();
}

class _KinanAppState extends ConsumerState<KinanApp> {
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<ForegroundNotice>? _notices;

  @override
  void initState() {
    super.initState();
    // A link or notification tap that arrived during start-up opens once the Navigator exists.
    WidgetsBinding.instance.addPostFrameCallback((_) => ref.read(deepLinkNavigatorProvider).attached());
    _notices = ref.read(pushNotificationServiceProvider)?.foreground.listen(_showNotice);
  }

  @override
  void dispose() {
    _notices?.cancel();
    super.dispose();
  }

  /// A notification received while the app is open (Android shows nothing by itself): in-app banner with "View".
  void _showNotice(ForegroundNotice n) {
    final ctx = ref.read(navigatorKeyProvider).currentContext;
    if (ctx == null || (n.title.isEmpty && n.body.isEmpty)) return;
    final route = n.route;
    _messenger.currentState?.showSnackBar(
      SnackBar(
        content: Text([n.title, n.body].where((x) => x.isNotEmpty).join('\n')),
        action: route == null
            ? null
            : SnackBarAction(
                label: AppLocalizations.of(ctx).notificationView,
                onPressed: () => ref.read(deepLinkNavigatorProvider).open(route),
              ),
      ),
    );
  }

  static const _brand = LaunchBrand(
    name: 'KINAN',
    color: AppColors.jade,
    scene: LaunchScene.products,
    logo: 'assets/images/logo-main.png',
    logoFill: .788,
    pictures: ['assets/images/launch-tech.webp', 'assets/images/launch-beauty.webp', 'assets/images/launch-kids.webp'],
    nativeLogo: 128,
  );

  Widget _launch(BuildContext context) {
    final t = AppLocalizations.of(context);
    return KinanLaunch(
      brand: _brand,
      texts: (morning: t.launchGoodMorning, afternoon: t.launchGoodAfternoon, evening: t.launchGoodEvening, wait: t.launchWait),
      interrupted: () => ref.read(navigatorKeyProvider).currentState?.canPop() ?? false, // a link or a notification opened a page
    );
  }

  @override
  Widget build(BuildContext context) {
    final config = ref.watch(appConfigProvider);
    final language = ref.watch(appLanguageProvider);
    final rtl = language == 'ar';
    final app = MaterialApp(
      restorationScopeId: 'kinan',
      navigatorKey: ref.watch(navigatorKeyProvider),
      navigatorObservers: [ref.watch(shellRouteObserverProvider)],
      scaffoldMessengerKey: _messenger,
      onGenerateTitle: (c) => AppLocalizations.of(c).appTitle,
      debugShowCheckedModeBanner: false,
      // Light by default, dark when the customer turns it on (the website's moon / sun button, `kinan_theme`).
      theme: AppTheme.light(rtl: rtl),
      darkTheme: AppTheme.dark(rtl: rtl),
      themeMode: ref.watch(themeModeProvider),
      locale: Locale(language),
      localizationsDelegates: const [...AppLocalizations.localizationsDelegates, AccountLocalizations.delegate],
      supportedLocales: AppLocalizations.supportedLocales,
      onGenerateInitialRoutes: (_) => [onGenerateAppRoute(const RouteSettings(name: '/'))!],
      onGenerateRoute: onGenerateAppRoute,
      // A1 onboarding covers the shop on a fresh install only; the Navigator stays mounted below it so a link that opened
      // the app is already on screen once the customer taps Skip / Start shopping.
      builder: (context, child) => Stack(
        children: [
          ShellFrame(child: child ?? const SizedBox.shrink()),
          if (!ref.watch(onboardingDoneProvider)) const Positioned.fill(child: OnboardingScreen()),
          if (ref.watch(launchMotionProvider) != LaunchMotion.none) Positioned.fill(child: _launch(context)),
        ],
      ),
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
