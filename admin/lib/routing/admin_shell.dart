// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

import '../core/admin_theme.dart';
import '../core/admin_ui.dart';
import '../features/access/access_module.dart';
import '../features/inbox/presentation/inbox_screen.dart';
import '../features/orders/presentation/orders_screen.dart';
import '../features/overview/presentation/home_screen.dart';
import 'more_screen.dart';
import '../l10n/admin_localizations.dart';

/// The v2 board's tabs: Home, Orders, Inbox (notifications, exceptions, tasks) and More (approvals, returns,
/// requests, money, staff, settings). A tab the account may not open is not shown at all; a section refused by the
/// server anyway shows the No access state.
enum AdminTab { home, orders, inbox, more }

bool seesOrders(AdminAccount a) => a.sees('orders') || a.sees('procurement') || a.sees('cancellations');

List<AdminTab> tabsFor(AdminAccount a) => [
  AdminTab.home,
  if (seesOrders(a)) AdminTab.orders,
  if (inboxPanesFor(a).isNotEmpty) AdminTab.inbox,
  AdminTab.more,
];

final adminTabProvider = NotifierProvider.autoDispose<AdminTabController, AdminTab>(AdminTabController.new);

class AdminTabController extends Notifier<AdminTab> {
  @override
  AdminTab build() => AdminTab.home;
  void show(AdminTab tab) => state = tab;
}

class AdminShell extends ConsumerWidget {
  const AdminShell({super.key, required this.account});
  final AdminAccount account;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final tabs = tabsFor(account);
    final selected = ref.watch(adminTabProvider);
    final tab = tabs.contains(selected) ? selected : AdminTab.home;
    final (String role, Color bg, Color fg) = account.owner
        ? (t.roleOwner, k.graphite, k.onGraphite)
        : (account.limited ? (t.roleLimited, k.marigoldSoft, k.marigoldText) : (t.roleStaff, k.chip, k.ink));
    return Scaffold(
      appBar: AppBar(
        titleSpacing: AppSpacing.lg,
        title: const AdminBrand(),
        actions: [
          Container(
            key: const Key('header.role'),
            margin: const EdgeInsetsDirectional.only(end: AppSpacing.lg),
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(color: bg, borderRadius: AppRadius.pill),
            child: Text(
              role,
              style: KinanType.of(context).body(size: 12, weight: FontWeight.w700, color: fg),
            ),
          ),
        ],
      ),
      body: SafeArea(
        bottom: false,
        child: switch (tab) {
          AdminTab.home => const HomeScreen(),
          AdminTab.orders => const OrdersScreen(),
          AdminTab.inbox => const InboxScreen(),
          AdminTab.more => const MoreScreen(),
        },
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tabs.indexOf(tab),
        onDestinationSelected: (i) => ref.read(adminTabProvider.notifier).show(tabs[i]),
        destinations: [
          for (final tb in tabs)
            switch (tb) {
              AdminTab.home => NavigationDestination(key: const Key('tab.home'), icon: const Icon(Icons.home_outlined), label: t.tabHome),
              AdminTab.orders => NavigationDestination(
                key: const Key('tab.orders'),
                icon: const Icon(Icons.receipt_long_outlined),
                label: t.tabOrders,
              ),
              AdminTab.inbox => NavigationDestination(
                key: const Key('tab.inbox'),
                icon: const Icon(Icons.inbox_outlined),
                label: t.tabInbox,
              ),
              AdminTab.more => NavigationDestination(key: const Key('tab.more'), icon: const Icon(Icons.menu), label: t.tabMore),
            },
        ],
      ),
    );
  }
}
