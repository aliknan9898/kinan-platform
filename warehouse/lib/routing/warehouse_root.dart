// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../features/access/access_module.dart';
import '../features/access/presentation/sign_in_screen.dart';
import 'warehouse_shell.dart';

/// Signed out → sign-in; signed in as warehouse staff → the shell. Customer and seller accounts never get in.
class WhRoot extends ConsumerWidget {
  const WhRoot({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Signed out (by the person, or the session ended): close every screen opened over the shell, so nothing of the
    // previous account stays visible above the sign-in screen.
    ref.listen(whAccountProvider, (previous, next) {
      if (previous?.value != null && next.value == null && !next.isLoading) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    });
    return switch (ref.watch(whAccountProvider)) {
      AsyncData(value: final WhAccount account) => WhShell(key: const Key('warehouse.shell'), account: account),
      AsyncData() || AsyncError() => const SignInScreen(),
      _ => const Scaffold(body: LoadingView()),
    };
  }
}
