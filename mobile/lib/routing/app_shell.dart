// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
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

/// `.tabbar`: surface, top hairline, five equal items (22px icon, 11px/600 label), jade when active, marigold badge
/// on the cart.
class KTabBar extends ConsumerWidget {
  const KTabBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final current = ref.watch(shellTabProvider);
    final count = ref.watch(cartCountProvider);
    final user = ref.watch(sessionProvider).user;
    final bottom = MediaQuery.paddingOf(context).bottom;
    Widget item(ShellTab tab, KinanIcon icon, String label) {
      final on = tab == current;
      final color = on ? k.jadeText : k.muted;
      return Expanded(
        child: Semantics(
          selected: on,
          button: true,
          label: tab == ShellTab.cart && count > 0 ? '$label ($count)' : label,
          excludeSemantics: true,
          child: InkResponse(
            key: Key('tab.${tab.name}'),
            onTap: () {
              HapticFeedback.selectionClick();
              ref.read(shellTabProvider.notifier).show(tab);
            },
            containedInkWell: true,
            highlightShape: BoxShape.rectangle,
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(vertical: 4),
              child: Stack(
                clipBehavior: Clip.none,
                alignment: AlignmentDirectional.topCenter,
                children: [
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (tab == ShellTab.account && user != null)
                        KAvatar(name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 22)
                      else
                        KIcon(icon, size: 22, color: color),
                      const SizedBox(height: 2),
                      Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: KinanType.of(context).body(size: 11, weight: FontWeight.w600, height: 1.3, color: color),
                      ),
                    ],
                  ),
                  if (tab == ShellTab.cart && count > 0)
                    PositionedDirectional(
                      top: -4,
                      start: 0,
                      end: 0,
                      child: Center(
                        child: Transform.translate(
                          offset: Offset(Directionality.of(context) == TextDirection.rtl ? -15 : 15, 0),
                          child: KBadge(count),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Material(
      color: k.surface,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: k.line)),
        ),
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(4, 6, 4, 6 + bottom),
          child: Row(
            children: [
              item(ShellTab.shop, KinanIcon.home, t.navHome),
              item(ShellTab.categories, KinanIcon.grid, t.navCategories),
              item(ShellTab.cart, KinanIcon.cart, t.navCart),
              item(ShellTab.orders, KinanIcon.box, t.navOrders),
              item(ShellTab.account, KinanIcon.user, t.navAccount),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bottom spacing for scrollable pages: the tab bar already keeps clear of the home indicator.
const double kTabBarGap = AppSpacing.xxl;
