// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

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

/// Preferences (language, appearance: light unless the user picks dark), the account, legal pages.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final account = ref.watch(staffAccountProvider).value;
    return Scaffold(
      appBar: AppBar(title: Text(t.settings)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(AppSpacing.page),
          children: [
            KPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(t.preferences, style: type.h2),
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
            if (account != null) ...[
              const SizedBox(height: AppSpacing.lg),
              KPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      spacing: 12,
                      children: [
                        KAvatar(
                          key: const Key('settings.avatar'),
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
                      key: const Key('settings.signout'),
                      label: t.signOut,
                      variant: KButtonVariant.ghost,
                      block: true,
                      onPressed: () async {
                        await ref.read(staffAccountProvider.notifier).signOut();
                        if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
                      },
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: AppSpacing.lg),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: AppSpacing.md,
              children: [
                TextButton(onPressed: () => open('/legal'), child: Text(t.legal)),
                TextButton(onPressed: () => open('/privacy'), child: Text(t.privacy)),
              ],
            ),
            const ShipFooter(),
          ],
        ),
      ),
    );
  }
}
