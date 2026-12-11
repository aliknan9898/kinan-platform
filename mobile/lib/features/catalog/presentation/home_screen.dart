// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../../../l10n/app_localizations.dart';

/// Home (placeholder until the catalogue arrives). Open to guests: no sign-in wall (App Store 5.1.1(v)).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key, this.accountRoute = '/account'});
  final String accountRoute;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final session = ref.watch(sessionProvider);
    final text = switch (session) {
      AuthenticatedState(:final user) => t.homeSignedInGreeting(user.name.isEmpty ? user.email : user.name),
      ExpiredState() => t.homeExpired,
      GuestState() => t.homeGuestGreeting,
    };
    return Scaffold(
      appBar: AppBar(
        title: Text(t.appTitle),
        actions: [
          if (session.isSignedIn)
            IconButton(
              key: const Key('home.account'),
              tooltip: t.accountTitle,
              icon: const Icon(Icons.person_outline),
              onPressed: () => Navigator.of(context).pushNamed(accountRoute),
            ),
        ],
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(24),
          child: Text(text, key: const Key('home.status')),
        ),
      ),
    );
  }
}
