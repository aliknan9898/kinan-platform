// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../deep_link/deep_link_providers.dart';

/// The bottom bar (design A20): Home · Categories · Cart · Orders · Account. The tab bar stays on screen under every
/// page; the highlighted tab follows the page on top.
enum ShellTab {
  shop('/'),
  categories('/categories'),
  cart('/cart'),
  orders('/orders'),
  account('/account');

  const ShellTab(this.route);

  /// Named route of the tab's first page.
  final String route;

  /// Which tab a page belongs to (same rule as the website: product, shop, search, collection pages are "Shop").
  static ShellTab forRoute(String? name) => switch (name) {
    '/categories' || '/category' => ShellTab.categories,
    '/cart' || '/checkout' => ShellTab.cart,
    '/orders' || '/order' || '/group' || '/tracking' || '/track' || '/return' => ShellTab.orders,
    '/account' || '/account/delete' || '/signin' || '/saved' || '/request' || '/addresses' || '/settings' => ShellTab.account,
    _ => ShellTab.shop,
  };
}

/// Number of items in the cart (tab-bar badge and top-bar cart icon). The cart feature provides it (composition).
final cartCountProvider = Provider<int>((ref) => 0);

/// The highlighted tab. Set by [ShellRouteObserver] whenever the page on top changes.
final shellTabProvider = NotifierProvider<ShellTabController, ShellTab>(ShellTabController.new);

class ShellTabController extends Notifier<ShellTab> {
  @override
  ShellTab build() => ShellTab.shop;

  /// Opens a tab like the website's tab links: back to the first page, then the tab's page on top of it.
  void show(ShellTab tab) {
    state = tab;
    final nav = ref.read(navigatorKeyProvider).currentState;
    if (nav == null) return;
    nav.popUntil((r) => r.isFirst);
    if (tab != ShellTab.shop) nav.pushNamed(tab.route);
  }

  void _follow(Route<dynamic>? top) {
    if (top is! PageRoute<dynamic>) return; // dialogs and sheets keep the tab of the page under them
    final next = ShellTab.forRoute(top.settings.name);
    if (next != state) state = next;
  }
}

/// Keeps [shellTabProvider] in step with the navigator (push, pop, iOS swipe back, Android back).
class ShellRouteObserver extends NavigatorObserver {
  ShellRouteObserver(this._ref);
  final Ref _ref;
  final _stack = <Route<dynamic>>[];

  void _sync() => Future.microtask(() => _ref.read(shellTabProvider.notifier)._follow(_stack.whereType<PageRoute<dynamic>>().lastOrNull));

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _stack.add(route);
    _sync();
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _stack.remove(route);
    _sync();
  }

  @override
  void didRemove(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _stack.remove(route);
    _sync();
  }

  @override
  void didReplace({Route<dynamic>? newRoute, Route<dynamic>? oldRoute}) {
    final i = oldRoute == null ? -1 : _stack.indexOf(oldRoute);
    if (i >= 0 && newRoute != null) {
      _stack[i] = newRoute;
    } else if (newRoute != null) {
      _stack.add(newRoute);
    }
    _sync();
  }
}

final shellRouteObserverProvider = Provider<ShellRouteObserver>((ref) => ShellRouteObserver(ref));
