// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import '../core/deep_link/app_route.dart';
import '../core/deep_link/deep_link_navigator.dart';
import '../features/account_compliance/presentation/account_screen.dart';
import '../features/account_compliance/presentation/delete_account_screen.dart';
import '../l10n/app_localizations.dart';

/// The app's route table. Link and notification routes arrive as validated [AppRoute] arguments only.
Route<dynamic>? onGenerateAppRoute(RouteSettings settings) {
  final arg = settings.arguments;
  final Widget? page = switch (settings.name) {
    AccountScreen.routeName => const AccountScreen(),
    DeleteAccountScreen.routeName => const DeleteAccountScreen(),
    DeepLinkNavigator.signInRequiredRoute when arg is AppRoute => SignInRequiredScreen(route: arg),
    _ when arg is AppRoute && arg is! HomeRoute && arg.name == settings.name => LinkTargetScreen(route: arg),
    _ => null,
  };
  return page == null ? null : MaterialPageRoute<void>(settings: settings, builder: (_) => page);
}

/// Shown when a guest opens an order / group / tracking / return link. The route opens by itself after sign-in.
class SignInRequiredScreen extends StatelessWidget {
  const SignInRequiredScreen({super.key, required this.route});
  final AppRoute route;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(t.linkSignInTitle)),
      body: Padding(
        padding: const EdgeInsetsDirectional.all(24),
        child: Text(t.linkSignInBody, key: const Key('link.signin')),
      ),
    );
  }
}

/// Placeholder destination for link / notification routes until each feature ships its screen (catalogue, orders,
/// consolidation, tracking, returns). Shows the validated reference only.
class LinkTargetScreen extends StatelessWidget {
  const LinkTargetScreen({super.key, required this.route});
  final AppRoute route;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final (title, detail) = switch (route) {
      ProductRoute(:final listingId) => (t.linkProductTitle, listingId),
      ShopRoute(:final shopId) => (t.linkShopTitle, shopId),
      OrderRoute(:final orderId) => (t.linkOrderTitle(orderId), ''),
      ConsolidationGroupRoute(:final groupCode) => (t.linkGroupTitle(groupCode), ''),
      ShipmentTrackingRoute(:final orderId, :final carrier, :final trackingNumber) => (
        t.linkTrackingTitle,
        [orderId, t.linkTrackingBody(carrierLabel(carrier), trackingNumber ?? '')].join(' · ').trim(),
      ),
      ReturnRoute(:final rmaCode) => (t.linkReturnTitle(rmaCode), ''),
      HomeRoute() => ('', ''),
    };
    return Scaffold(
      appBar: AppBar(title: Text(title, key: const Key('link.title'))),
      body: Padding(
        padding: const EdgeInsetsDirectional.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [if (detail.isNotEmpty) Text(detail), const SizedBox(height: 12), Text(t.linkComingSoon)],
        ),
      ),
    );
  }
}

String carrierLabel(Carrier? c) => switch (c) {
  Carrier.eub => 'EUB',
  Carrier.sfc => 'SFC',
  Carrier.fourPx => '4PX',
  null => '',
};
