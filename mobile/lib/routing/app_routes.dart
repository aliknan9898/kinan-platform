// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../features/account_compliance/account_compliance_module.dart';

import 'package:material_ui/material_ui.dart';

import '../core/deep_link/app_route.dart';
import '../core/deep_link/deep_link_navigator.dart';
import '../features/account_compliance/presentation/account_screen.dart';
import '../features/account_compliance/presentation/delete_account_screen.dart';
import '../features/auth/auth_module.dart';
import '../features/cart_checkout/presentation/cart_screen.dart';
import '../features/catalog/catalog_module.dart';
import '../features/catalog/presentation/product_screen.dart';
import '../features/orders_tracking/orders_module.dart';
import '../features/rma_returns/rma_module.dart';
import '../core/theme/app_colors.dart';
import '../l10n/app_localizations.dart';

/// The app's route table. Link and notification routes arrive as validated [AppRoute] arguments only.
Route<dynamic>? onGenerateAppRoute(RouteSettings settings) {
  final arg = settings.arguments;
  final Widget? page = switch (settings.name) {
    '/' => const HomeScreen(),
    CategoriesScreen.routeName => const CategoriesScreen(),
    '/cart' => const CartScreen(),
    '/track' when arg == null => const GuestTrackingScreen(),
    '/request' => const RequestScreen(),
    '/orders' => const OrdersScreen(),
    AccountScreen.routeName => const AccountScreen(),
    DeleteAccountScreen.routeName => const DeleteAccountScreen(),
    DeepLinkNavigator.signInRequiredRoute when arg is AppRoute => SignInRequiredScreen(route: arg),
    _ when arg is AppRoute && arg.name == settings.name => switch (arg) {
      ProductRoute(:final listingId) => ProductScreen(listingId: listingId),
      ShopRoute(:final shopId) => ShopScreen(shopId: shopId),
      CollectionRoute(:final collectionId, :final group) => CollectionScreen(collectionId: collectionId, group: group),
      DealsRoute() => const DealsScreen(),
      OrderRoute(:final orderId) => OrderDetailScreen(orderId: orderId),
      ShipmentTrackingRoute(:final orderId) => OrderDetailScreen(orderId: orderId),
      ConsolidationGroupRoute(:final orderId?) => OrderDetailScreen(orderId: orderId),
      ConsolidationGroupRoute() => const OrdersScreen(),
      ReturnRoute(:final rmaCode) => ReturnsScreen(highlight: rmaCode),
      HomeRoute() => null,
    },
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
      body: SignInGate(
        // Guests: why sign-in is needed, then the same sign-in choices as everywhere else.
        guestHeader: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(24, 24, 24, 0),
          child: Text(t.linkSignInBody, key: const Key('link.signin')),
        ),
        child: const Center(child: Icon(Icons.check_circle, size: 64, color: AppColors.emerald)),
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
