// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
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
    final dark = ref.watch(themeModeProvider) == ThemeMode.dark;
    final tab = ref.watch(sellerTabProvider);
    final shop = ref.watch(sellerShopProvider).value;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: AppSpacing.lg,
        title: const SellerBrand(),
        actions: [
          IconButton(
            key: const Key('header.theme'),
            tooltip: dark ? t.themeLight : t.themeDark,
            onPressed: () => ref.read(themeModeProvider.notifier).toggle(),
            icon: Icon(dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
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
        selectedIndex: tab.index,
        onDestinationSelected: (i) => ref.read(sellerTabProvider.notifier).show(SellerTab.values[i]),
        destinations: [
          NavigationDestination(key: const Key('tab.dashboard'), icon: const Icon(Icons.space_dashboard_outlined), label: t.navDashboard),
          NavigationDestination(key: const Key('tab.products'), icon: const Icon(Icons.inventory_2_outlined), label: t.navProducts),
          NavigationDestination(key: const Key('tab.orders'), icon: const Icon(Icons.receipt_long_outlined), label: t.navOrders),
          NavigationDestination(key: const Key('tab.earnings'), icon: const Icon(Icons.payments_outlined), label: t.navEarnings),
          NavigationDestination(key: const Key('tab.account'), icon: const Icon(Icons.person_outline), label: t.navAccount),
        ],
      ),
    );
  }
}
