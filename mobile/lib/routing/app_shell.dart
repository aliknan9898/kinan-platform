// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/tab_bar_3d.dart';
import 'package:material_ui/material_ui.dart';

import '../core/session/session_controller.dart';
import '../core/theme/app_colors.dart';
import '../core/theme/app_theme.dart';
import '../core/ui/kinan_icons.dart';
import '../core/ui/kinan_ui.dart';
import '../core/ui/shell_tab.dart';
import '../l10n/app_localizations.dart';

final offlineProvider = StreamProvider<bool>((ref) async* {
  final connectivity = Connectivity();
  try {
    yield (await connectivity.checkConnectivity()).contains(ConnectivityResult.none);
    yield* connectivity.onConnectivityChanged.map((items) => items.contains(ConnectivityResult.none)).distinct();
  } on MissingPluginException {
    return;
  }
});

/// Wraps the app's navigator (MaterialApp.builder): pages above, the website's tab bar below. The tab bar hides while
/// the keyboard is open so forms keep their space.
class ShellFrame extends ConsumerStatefulWidget {
  const ShellFrame({super.key, required this.child});
  final Widget child;

  @override
  ConsumerState<ShellFrame> createState() => _ShellFrameState();
}

class _ShellFrameState extends ConsumerState<ShellFrame> with RestorationMixin {
  final tab = RestorableInt(0);
  @override
  String get restorationId => 'shell';
  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(tab, 'tab');
    final index = tab.value;
    if (index > 0 && index < ShellTab.values.length) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) ref.read(shellTabProvider.notifier).show(ShellTab.values[index]);
      });
    }
  }

  @override
  void dispose() {
    tab.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(shellTabProvider, (_, next) => tab.value = next.index);
    final child = widget.child;

    final media = MediaQuery.of(context);
    final keyboard = media.viewInsets.bottom > 0;
    final k = context.k;
    // Status bar / navigation bar icons follow the theme (edge-to-edge: the app draws behind both bars).
    final overlay = (k.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(
      statusBarColor: Colors.transparent,
      systemNavigationBarColor: Colors.transparent,
      systemNavigationBarContrastEnforced: false,
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlay,
      child: ColoredBox(
        color: k.paper,
        child: Column(
          children: [
            if (ref.watch(offlineProvider).value == true)
              SafeArea(
                bottom: false,
                child: Semantics(
                  liveRegion: true,
                  child: Text(AppLocalizations.of(context).offlineBanner, style: KinanType.of(context).body(size: 13, color: k.warn)),
                ),
              ),
            Expanded(
              key: const ValueKey('navigation'),
              child: keyboard ? child : MediaQuery.removePadding(context: context, removeBottom: true, child: child),
            ),
            if (!keyboard) const KTabBar(),
          ],
        ),
      ),
    );
  }
}

/// The shop's five tabs in the raised bar all Kinan apps share, with the count on the cart.
class KTabBar extends ConsumerWidget {
  const KTabBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final user = ref.watch(sessionProvider).user;
    KTab tab(ShellTab tab, KinanIcon icon, String label, {int badge = 0}) => KTab(
      id: tab.name,
      label: label,
      badge: badge,
      icon: (color) => tab == ShellTab.account && user != null
          ? KAvatar(name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 22)
          : KIcon(icon, size: 22, color: color),
    );
    return KFloatingTabBar(
      selected: ref.watch(shellTabProvider).index,
      onSelect: (i) => ref.read(shellTabProvider.notifier).show(ShellTab.values[i]),
      tabs: [
        // In the order of [ShellTab].
        tab(ShellTab.shop, KinanIcon.home, t.navHome),
        tab(ShellTab.categories, KinanIcon.grid, t.navCategories),
        tab(ShellTab.cart, KinanIcon.cart, t.navCart, badge: ref.watch(cartCountProvider)),
        tab(ShellTab.orders, KinanIcon.box, t.navOrders),
        tab(ShellTab.account, KinanIcon.user, t.navAccount),
      ],
    );
  }
}

/// Bottom spacing for scrollable pages: the tab bar already keeps clear of the home indicator.
const double kTabBarGap = AppSpacing.xxl;
