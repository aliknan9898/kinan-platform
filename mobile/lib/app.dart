// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/deep_link/deep_link_providers.dart';
import 'core/di/providers.dart';
import 'core/push/push_notification_service.dart';
import 'core/push/push_providers.dart';
import 'features/account_compliance/presentation/account_screen.dart';
import 'features/catalog/presentation/home_screen.dart';
import 'l10n/app_localizations.dart';
import 'routing/app_routes.dart';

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

  @override
  Widget build(BuildContext context) {
    final config = ref.watch(appConfigProvider);
    final app = MaterialApp(
      navigatorKey: ref.watch(navigatorKeyProvider),
      scaffoldMessengerKey: _messenger,
      onGenerateTitle: (c) => AppLocalizations.of(c).appTitle,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF0F766E), useMaterial3: true),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: const HomeScreen(accountRoute: AccountScreen.routeName),
      onGenerateRoute: onGenerateAppRoute,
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
