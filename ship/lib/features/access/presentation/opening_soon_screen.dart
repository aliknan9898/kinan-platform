// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_ui.dart';
import '../../../l10n/ship_localizations.dart';
import '../access_module.dart';
import 'sign_in_screen.dart';

/// `public/ship-soon.html`: what everyone sees while Kinan Ship is closed to them. Staff sign in from here; a
/// signed-in account the server does not let in is told why and can sign out.
class OpeningSoonScreen extends ConsumerWidget {
  const OpeningSoonScreen({super.key, this.onSettings});
  final VoidCallback? onSettings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final account = ref.watch(staffAccountProvider).value;
    return Scaffold(
      appBar: AppBar(
        title: const ShipBrand(),
        actions: [
          if (onSettings != null)
            IconButton(
              key: const Key('soon.settings'),
              tooltip: t.settings,
              icon: const Icon(Icons.settings_outlined),
              onPressed: onSettings,
            ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(AppSpacing.page),
          children: [
            const SizedBox(height: AppSpacing.lg),
            Center(child: Image.asset('assets/images/logo-ship.png', width: 120, height: 120)),
            const SizedBox(height: AppSpacing.lg),
            Center(child: KPill(t.openingSoon)),
            const SizedBox(height: AppSpacing.md),
            Text(t.soonTitle, style: type.h1, textAlign: TextAlign.center),
            const SizedBox(height: AppSpacing.md),
            Text(t.soonBody, style: type.body(), textAlign: TextAlign.center),
            const SizedBox(height: AppSpacing.xl),
            if (account == null) ...[
              Text(
                t.staffOnly,
                style: type.body(size: 13, color: k.muted),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.md),
              KButton(
                key: const Key('soon.signin'),
                label: t.staffSignIn,
                block: true,
                onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const SignInScreen())),
              ),
            ] else ...[
              KNextStep(child: Text(t.notAllowed, key: const Key('soon.notAllowed'))),
              const SizedBox(height: AppSpacing.sm),
              Text(
                t.signedInAs(account.user.email),
                style: type.body(size: 13, color: k.muted),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.md),
              KButton(
                key: const Key('soon.signout'),
                label: t.signOut,
                variant: KButtonVariant.ghost,
                block: true,
                onPressed: () => ref.read(staffAccountProvider.notifier).signOut(),
              ),
            ],
            const SizedBox(height: AppSpacing.md),
            TextButton(onPressed: () => ref.read(openSitePageProvider)('/shop'), child: Text(t.visitShop)),
            const ShipFooter(),
          ],
        ),
      ),
    );
  }
}
