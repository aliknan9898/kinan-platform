// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:material_ui/material_ui.dart';

import '../features/access/access_module.dart';
import '../features/access/presentation/sign_in_screen.dart';
import '../features/operations/presentation/operations_screen.dart';
import '../features/settings/presentation/account_screen.dart';

/// Signed in with warehouse access → the operations screen; otherwise sign-in, like `/warehouse` on the website.
class WarehouseRoot extends ConsumerWidget {
  const WarehouseRoot({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(browserSignInProvider); // listens for the link back from Google from the first frame
    final account = ref.watch(warehouseAccountProvider);
    return switch (account) {
      AsyncValue(isLoading: true) => const Scaffold(body: LoadingView()),
      AsyncError(:final error) => Scaffold(
        body: ErrorView(error: error, onRetry: () => ref.invalidate(warehouseAccountProvider)),
      ),
      AsyncValue(value: final a?) => OperationsScreen(
        key: ValueKey(a.user.id),
        user: a.user,
        onAccount: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const AccountScreen())),
      ),
      _ => const SignInScreen(),
    };
  }
}
