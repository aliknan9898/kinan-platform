// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/widgets.dart';

import 'app_route.dart';

/// Opens [AppRoute]s from links and notification taps.
///  * Before the first frame (cold start from a tap) the route waits until the navigator exists.
///  * Order-related routes need a session: a guest sees the "sign in to view" screen and the route is kept; it opens
///    as soon as the customer signs in ([onSignedIn]). Signing out drops it ([onSignedOut]).
class DeepLinkNavigator {
  DeepLinkNavigator({required this.navigatorKey, required this.isSignedIn});

  static const signInRequiredRoute = '/sign-in-required';
  final GlobalKey<NavigatorState> navigatorKey;
  final bool Function() isSignedIn;
  AppRoute? _pendingSignIn;
  AppRoute? _pendingNavigator;

  /// The route waiting for a sign-in, if any.
  AppRoute? get pendingSignIn => _pendingSignIn;

  void open(AppRoute? route) {
    if (route == null) return;
    if (route.requiresSignIn && !isSignedIn()) {
      _pendingSignIn = route;
      _push(signInRequiredRoute, route);
      return;
    }
    _push(route.name, route);
  }

  void onSignedIn() {
    final r = _pendingSignIn;
    _pendingSignIn = null;
    if (r != null) _push(r.name, r);
  }

  void onSignedOut() => _pendingSignIn = null;

  /// Call once the app's Navigator is built (opens a route that arrived during start-up).
  void attached() {
    final r = _pendingNavigator;
    _pendingNavigator = null;
    if (r != null) open(r);
  }

  void _push(String name, AppRoute route) {
    final nav = navigatorKey.currentState;
    if (nav == null) {
      _pendingNavigator = route;
      return;
    }
    if (route is HomeRoute) {
      nav.popUntil((r) => r.isFirst);
      return;
    }
    nav.pushNamed(name, arguments: route);
  }
}
