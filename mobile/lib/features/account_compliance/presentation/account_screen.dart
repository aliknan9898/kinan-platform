// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/session_controller.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import 'delete_account_screen.dart';

/// Account: sign-out and the always-visible "Delete account" entry (Apple requires it to be easy to find).
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});
  static const routeName = '/account';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final signedIn = ref.watch(sessionProvider).isSignedIn;
    return Scaffold(
      appBar: AppBar(title: Text(t.accountTitle)),
      body: ListView(
        children: [
          if (signedIn) ...[
            ListTile(
              leading: const Icon(Icons.logout),
              title: Text(t.signOut),
              onTap: () async {
                await ref.read(authControllerProvider).signOut();
                if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
              },
            ),
            ListTile(
              key: const Key('account.delete'),
              leading: Icon(Icons.delete_forever, color: Theme.of(context).colorScheme.error),
              title: Text(t.deleteAccountEntry),
              onTap: () => Navigator.of(context).pushNamed(DeleteAccountScreen.routeName),
            ),
          ],
        ],
      ),
    );
  }
}
