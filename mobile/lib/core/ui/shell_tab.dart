// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The bottom-bar tabs of the app shell. Lives in core so any feature can switch tab (e.g. "View cart").
enum ShellTab { home, search, cart, account }

final shellTabProvider = NotifierProvider<ShellTabController, ShellTab>(ShellTabController.new);

class ShellTabController extends Notifier<ShellTab> {
  @override
  ShellTab build() => ShellTab.home;

  void show(ShellTab tab) => state = tab;
}
