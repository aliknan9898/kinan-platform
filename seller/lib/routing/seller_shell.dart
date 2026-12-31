// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/notifications/notifications_bell.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_icons.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/tab_bar_3d.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../core/seller_ui.dart';
import '../features/account/presentation/account_screen.dart';
import '../features/auth/seller_auth_module.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/earnings/presentation/earnings_screen.dart';
import '../features/orders/presentation/orders_screen.dart';
import '../features/products/presentation/products_screen.dart';
import '../l10n/seller_localizations.dart';
import 'seller_tab.dart';

/// Website layout on a phone: top bar (brand + shop name) and the bottom tab bar. Tabs keep their state.
class SellerShell extends ConsumerWidget {
  const SellerShell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = SellerLocalizations.of(context);
    final k = context.k;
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
          KNotificationsBell(
            app: 'seller',
            onOpen: (_, url) {
              final tab = sellerTabOf(url);
              if (tab != null) {
                ref.read(sellerTabProvider.notifier).show(tab);
              } else {
                ref.read(openSitePageProvider)(url);
              }
            },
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
        children: const [DashboardScreen(), SellerOrdersScreen(), ProductsScreen(), EarningsScreen(), AccountScreen()],
      ),
      bottomNavigationBar: KFloatingTabBar(
        selected: tab.index,
        onSelect: (i) => ref.read(sellerTabProvider.notifier).show(SellerTab.values[i]),
        tabs: [
          for (final (id, icon, label) in [
            ('dashboard', Icons.home_outlined, t.navHome),
            ('orders', Icons.receipt_long_outlined, t.navOrders),
            ('products', Icons.inventory_2_outlined, t.navProducts),
            ('earnings', Icons.payments_outlined, t.navEarnings),
            ('account', Icons.more_horiz, t.navMore),
          ])
            KTab(
              id: id,
              label: label,
              icon: (color) => Icon(icon, size: 22, color: color),
            ),
        ],
      ),
    );
  }
}
