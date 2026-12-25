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

import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';

/// D10 Settings: language and appearance (here only, never in the header), the account, sign out, legal pages.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final account = ref.watch(adminAccountProvider).value;
    return KPage(
      key: const Key('settings'),
      children: [
        const SizedBox(height: AppSpacing.md),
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
                const SizedBox(height: 4),
                Text(
                  account.owner ? t.roleOwner : (account.limited ? t.roleLimited : t.roleStaff),
                  style: type.body(weight: FontWeight.w600),
                ),
                const SizedBox(height: AppSpacing.md),
                KButton(
                  key: const Key('settings.signout'),
                  label: t.signOut,
                  variant: KButtonVariant.ghost,
                  block: true,
                  onPressed: () => ref.read(adminAccountProvider.notifier).signOut(),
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
            TextButton(onPressed: () => open('/legal'), child: KActionLabel(t.legal)),
            TextButton(onPressed: () => open('/privacy'), child: KActionLabel(t.privacy)),
          ],
        ),
      ],
    );
  }
}
