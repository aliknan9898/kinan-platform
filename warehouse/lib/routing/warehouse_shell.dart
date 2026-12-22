// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

import '../core/warehouse_async.dart';
import '../core/warehouse_ui.dart';
import '../features/access/access_module.dart';
import '../features/settings/presentation/settings_screen.dart';
import '../features/warehouse/dashboard_screen.dart';
import '../features/warehouse/dispatch_screen.dart';
import '../features/warehouse/inventory_screen.dart';
import '../features/warehouse/receive_screen.dart';
import '../l10n/wh_localizations.dart';

/// Five tabs, in the order of a parcel's day: Dashboard, Receive, Scan, Inventory, Dispatch. Settings (language,
/// theme, sign out) open from the gear in the header.
enum WhTab { dashboard, receive, scan, inventory, dispatch }

final whTabProvider = NotifierProvider.autoDispose<WhTabController, WhTab>(WhTabController.new);

class WhTabController extends Notifier<WhTab> {
  @override
  WhTab build() => WhTab.dashboard;
  void show(WhTab tab) => state = tab;
}

class WhShell extends ConsumerWidget {
  const WhShell({super.key, required this.account});
  final WhAccount account;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = WhLocalizations.of(context);
    final tab = ref.watch(whTabProvider);
    return PopScope(
      // Android back: first to the dashboard, then out of the app.
      canPop: tab == WhTab.dashboard,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) ref.read(whTabProvider.notifier).show(WhTab.dashboard);
      },
      child: Scaffold(
        appBar: AppBar(
          titleSpacing: AppSpacing.lg,
          title: const WhBrand(),
          actions: [
            IconButton(
              key: const Key('header.settings'),
              tooltip: t.tabSettings,
              icon: const Icon(Icons.settings_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (c) => WhSubPage(title: WhLocalizations.of(c).tabSettings, child: const SettingsScreen()),
                ),
              ),
            ),
          ],
        ),
        body: SafeArea(
          bottom: false,
          child: switch (tab) {
            WhTab.dashboard => const DashboardScreen(),
            WhTab.receive => const ReceiveScreen(),
            WhTab.scan => const ScanScreen(),
            WhTab.inventory => const InventoryScreen(),
            WhTab.dispatch => const DispatchScreen(),
          },
        ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: tab.index,
          onDestinationSelected: (i) => ref.read(whTabProvider.notifier).show(WhTab.values[i]),
          destinations: [
            NavigationDestination(key: const Key('tab.dashboard'), icon: const Icon(Icons.space_dashboard_outlined), label: t.tabDashboard),
            NavigationDestination(key: const Key('tab.receive'), icon: const Icon(Icons.move_to_inbox_outlined), label: t.tabReceive),
            NavigationDestination(key: const Key('tab.scan'), icon: const Icon(Icons.qr_code_scanner), label: t.tabScan),
            NavigationDestination(key: const Key('tab.inventory'), icon: const Icon(Icons.inventory_2_outlined), label: t.tabInventory),
            NavigationDestination(key: const Key('tab.dispatch'), icon: const Icon(Icons.outbox_outlined), label: t.tabDispatch),
          ],
        ),
      ),
    );
  }
}
