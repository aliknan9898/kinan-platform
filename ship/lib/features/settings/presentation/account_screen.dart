// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_ui.dart';
import '../../../l10n/ship_localizations.dart';
import '../../access/access_module.dart';

/// Account: the signed-in person (or sign-in), the settings (language, appearance: light unless the user picks dark) and
/// the legal pages.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key, required this.onSignIn, required this.onDelete});

  /// Opens the sign-in screen (wired in routing: features do not import each other's screens).
  final VoidCallback onSignIn;

  /// Opens "Delete account". Customers only: the owner manages staff accounts, and the server refuses them here.
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final account = ref.watch(staffAccountProvider).value;
    return Scaffold(
      appBar: AppBar(title: Text(t.account)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(AppSpacing.page),
          children: [
            if (account != null)
              KPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      spacing: 12,
                      children: [
                        KAvatar(
                          key: const Key('account.avatar'),
                          name: account.user.name.isEmpty ? account.user.email : account.user.name,
                          url: account.user.avatar,
                          size: 44,
                        ),
                        Expanded(
                          child: Text(t.signedInAs(account.user.email), style: type.body(size: 13, color: k.muted)),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                    KButton(
                      key: const Key('account.signout'),
                      label: t.signOut,
                      variant: KButtonVariant.ghost,
                      block: true,
                      onPressed: () async {
                        await ref.read(staffAccountProvider.notifier).signOut();
                        if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
                      },
                    ),
                    if (account.user.role == 'buyer')
                      TextButton(
                        key: const Key('account.delete'),
                        style: TextButton.styleFrom(foregroundColor: k.bad),
                        onPressed: onDelete,
                        child: KActionLabel(t.deleteAccount),
                      ),
                  ],
                ),
              )
            else
              KPanel(
                child: KButton(key: const Key('account.signin'), label: t.signIn, block: true, onPressed: onSignIn),
              ),
            const SizedBox(height: AppSpacing.lg),
            KPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(t.settings, style: type.h2),
                  const SizedBox(height: AppSpacing.md),
                  KField(
                    label: t.language,
                    child: KSegmented<String>(
                      key: const Key('settings.language'),
                      values: const ['en', 'ar'],
                      labels: const ['English', 'العربية'],
                      selected: ref.watch(appLanguageProvider),
                      onChanged: (v) => ref.read(appLanguageProvider.notifier).set(v),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  KField(
                    label: t.theme,
                    child: KSegmented<ThemeMode>(
                      key: const Key('settings.theme'),
                      values: const [ThemeMode.light, ThemeMode.dark],
                      labels: [t.light, t.dark],
                      selected: ref.watch(themeModeProvider),
                      onChanged: (v) => ref.read(themeModeProvider.notifier).set(v),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: AppSpacing.md,
              children: [
                TextButton(onPressed: () => open('/legal'), child: KActionLabel(t.legal)),
                TextButton(onPressed: () => open('/privacy'), child: KActionLabel(t.privacy)),
              ],
            ),
            const ShipFooter(),
          ],
        ),
      ),
    );
  }
}
