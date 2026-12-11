// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/ui/shell_tab.dart';
import '../features/account_compliance/presentation/account_screen.dart';
import '../features/cart_checkout/cart_module.dart';
import '../features/cart_checkout/presentation/cart_screen.dart';
import '../features/catalog/presentation/home_screen.dart';
import '../features/catalog/presentation/search_screen.dart';
import '../l10n/app_localizations.dart';

/// The app's first screen: Home · Search · Cart · Account, all open to guests. Tabs keep their state (IndexedStack).
class AppShell extends ConsumerWidget {
  const AppShell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final tab = ref.watch(shellTabProvider);
    final count = ref.watch(cartControllerProvider.select((c) => c.itemCount));
    Widget cartIcon(IconData icon) => Badge(isLabelVisible: count > 0, label: Text('$count'), child: Icon(icon));
    return Scaffold(
      body: IndexedStack(
        index: tab.index,
        children: const [HomeScreen(accountRoute: null), SearchScreen(), CartScreen(), AccountScreen()],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab.index,
        onDestinationSelected: (i) => ref.read(shellTabProvider.notifier).show(ShellTab.values[i]),
        destinations: [
          NavigationDestination(
            key: const Key('tab.home'),
            icon: const Icon(Icons.storefront_outlined),
            selectedIcon: const Icon(Icons.storefront),
            label: t.navHome,
          ),
          NavigationDestination(key: const Key('tab.search'), icon: const Icon(Icons.search), label: t.navSearch),
          NavigationDestination(
            key: const Key('tab.cart'),
            icon: cartIcon(Icons.shopping_bag_outlined),
            selectedIcon: cartIcon(Icons.shopping_bag),
            label: t.navCart,
          ),
          NavigationDestination(
            key: const Key('tab.account'),
            icon: const Icon(Icons.person_outline),
            selectedIcon: const Icon(Icons.person),
            label: t.navAccount,
          ),
        ],
      ),
    );
  }
}
