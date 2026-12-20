// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../features/access/access_module.dart';
import '../features/access/presentation/sign_in_screen.dart';
import 'admin_shell.dart';

/// Signed out → D1 sign-in; signed in as a team member → the shell. Customer and seller accounts never get in.
class AdminRoot extends ConsumerWidget {
  const AdminRoot({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(googleSignInProvider); // listens for the link back from Google from the first frame
    // Signed out (by the person, or the session ended): close every screen opened over the shell, so nothing of the
    // previous account stays visible above the sign-in screen.
    ref.listen(adminAccountProvider, (previous, next) {
      if (previous?.value != null && next.value == null && !next.isLoading) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    });
    return switch (ref.watch(adminAccountProvider)) {
      AsyncData(value: final AdminAccount account) => AdminShell(key: const Key('admin.shell'), account: account),
      AsyncData() || AsyncError() => const SignInScreen(),
      _ => const Scaffold(body: LoadingView()),
    };
  }
}
