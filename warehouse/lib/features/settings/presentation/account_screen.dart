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

import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../../access/access_module.dart';

/// The person, the settings (language, light or dark) and sign-out: the header's account menu on the website.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final open = ref.read(openSitePageProvider);
    final user = ref.watch(warehouseAccountProvider).value?.user;
    return Scaffold(
      appBar: AppBar(title: Text(t.account)),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: ListView(
              padding: const EdgeInsetsDirectional.all(AppSpacing.page),
              children: [
                if (user != null)
                  KPanel(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: 16,
                      children: [
                        Row(
                          spacing: 12,
                          children: [
                            KAvatar(name: user.name.isEmpty ? user.email : user.name, url: user.avatar, size: 44),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(user.name, style: type.h3),
                                  Text(user.email, style: type.body(size: 13, color: k.muted)),
                                ],
                              ),
                            ),
                          ],
                        ),
                        WhButton(
                          key: const Key('account.signout'),
                          label: t.signOut,
                          ghost: true,
                          block: true,
                          onPressed: () async {
                            final nav = Navigator.of(context);
                            await ref.read(warehouseAccountProvider.notifier).signOut();
                            nav.popUntil((r) => r.isFirst);
                          },
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: AppSpacing.lg),
                KPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: 16,
                    children: [
                      Text(t.settings, style: type.h2),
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
                const WarehouseFooter(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
