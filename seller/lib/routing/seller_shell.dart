// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_icons.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../core/seller_ui.dart';
import '../features/account/presentation/account_screen.dart';
import '../features/auth/seller_auth_module.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/earnings/presentation/earnings_screen.dart';
import '../features/orders/presentation/orders_screen.dart';
import '../features/products/presentation/products_screen.dart';
import '../features/products/products_module.dart' show openAddProduct;
import '../l10n/seller_localizations.dart';
import 'seller_tab.dart';

/// Website layout on a phone: top bar (brand + shop name) and the bottom tab bar. Tabs keep their state.
class SellerShell extends ConsumerWidget {
  const SellerShell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
    // Add opens a sheet and does not have a page in the IndexedStack.
    const destinations = [SellerTab.dashboard, SellerTab.products, null, SellerTab.orders, SellerTab.earnings, SellerTab.account];
    final tab = ref.watch(sellerTabProvider);
    final shop = ref.watch(sellerShopProvider).value;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: AppSpacing.lg,
        title: const SellerBrand(),
        actions: [
          // Light / dark is chosen in Account → Preferences only (owner decision), not in the header.
          // The store icon (the one Kinan Shop shows for Seller Center) goes the other way: to Kinan Shop. `/shop` is
          // one of the Kinan Shop app's verified app links, so the phone opens that app when installed, else the site.
          KIconButton(
            key: const Key('header.kinanShop'),
            icon: KinanIcon.seller,
            color: k.jadeText,
            tooltip: t.openKinanShop,
            onPressed: () => ref.read(openSitePageProvider)('/shop'),
          ),
          if (shop != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: AppSpacing.sm),
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .32),
                child: TextButton(
                  key: const Key('header.shop'),
                  style: TextButton.styleFrom(backgroundColor: k.soft),
                  onPressed: () => ref.read(sellerTabProvider.notifier).show(SellerTab.account),
                  child: Text(
                    shop.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: KinanType.of(context).body(size: 13, color: k.ink),
                  ),
                ),
              ),
            ),
        ],
      ),
      body: IndexedStack(
        index: tab.index,
        children: const [DashboardScreen(), ProductsScreen(), SellerOrdersScreen(), EarningsScreen(), AccountScreen()],
      ),
      bottomNavigationBar: NavigationBar(
        labelTextStyle: WidgetStatePropertyAll(
          KinanType.of(context).body(size: MediaQuery.sizeOf(context).width < 370 ? 10 : 12, weight: FontWeight.w600),
        ),
        selectedIndex: destinations.indexOf(tab),
        onDestinationSelected: (i) async {
          final destination = destinations[i];
          if (destination == null) {
            await openAddProduct(context, ref);
          } else {
            ref.read(sellerTabProvider.notifier).show(destination);
          }
        },
        destinations: [
          NavigationDestination(
            key: const Key('tab.dashboard'),
            icon: const Icon(Icons.space_dashboard_outlined),
            label: MediaQuery.sizeOf(context).width < 450 ? t.navHome : t.navDashboard,
          ),
          NavigationDestination(key: const Key('tab.products'), icon: const Icon(Icons.inventory_2_outlined), label: t.navProducts),
          NavigationDestination(key: const Key('tab.add'), icon: const Icon(Icons.add_circle_outline), label: t.navAdd),
          NavigationDestination(key: const Key('tab.orders'), icon: const Icon(Icons.receipt_long_outlined), label: t.navOrders),
          NavigationDestination(key: const Key('tab.earnings'), icon: const Icon(Icons.payments_outlined), label: t.navEarnings),
          NavigationDestination(key: const Key('tab.account'), icon: const Icon(Icons.person_outline), label: t.navAccount),
        ],
      ),
    );
  }
}
