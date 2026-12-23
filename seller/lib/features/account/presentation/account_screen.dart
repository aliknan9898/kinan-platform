// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/seller_ui.dart';
import '../../../l10n/seller_localizations.dart';
import '../../auth/domain/seller_account.dart';
import '../../auth/seller_auth_module.dart';
import 'shop_settings_form.dart';

/// Shop and sign-in details, language and theme (same device keys as the website), links to the Seller Center,
/// Seller Terms and Privacy Policy, and sign out (erases the session from the phone).
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final stack = MediaQuery.sizeOf(context).width < 360 || MediaQuery.textScalerOf(context).scale(14) > 17;
    final t = SellerLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final account = ref.watch(sellerAccountProvider).value;
    final shop = ref.watch(sellerShopProvider).value;
    final open = ref.read(openSitePageProvider);
    return KPage(
      onRefresh: () => ref.refresh(sellerShopProvider.future),
      children: [
        SellerPageHead(t.accountTitle),
        KPanel(
          child: Row(
            spacing: 12,
            children: [
              if (account != null)
                KAvatar(
                  key: const Key('account.avatar'),
                  name: account.user.name.isEmpty ? account.user.email : account.user.name,
                  url: account.user.avatar,
                  size: 56,
                ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (shop != null) Text(shop.name, key: const Key('account.shop'), style: type.h3),
                    if (account != null) Text(account.user.email, style: type.body(size: 14, color: k.muted)),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        // Website Account page: collapsible groups, "Shop settings" first.
        if (shop != null) ...[
          KDisclosure(
            key: const Key('account.settings'),
            title: t.shopSettings,
            children: [
              ShopSettingsForm(key: ValueKey('settings.${shop.id}'), shop: shop),
              if (shop.status == ShopStatus.active)
                Flex(
                  direction: stack ? Axis.vertical : Axis.horizontal,
                  crossAxisAlignment: stack ? CrossAxisAlignment.stretch : CrossAxisAlignment.center,
                  children: [
                    Flexible(
                      flex: stack ? 0 : 1,
                      fit: FlexFit.tight,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t.yourShopInKinan, style: type.body(weight: FontWeight.w700)),
                          Text(t.yourShopInKinanBody, style: type.body(size: 13, color: k.muted)),
                        ],
                      ),
                    ),
                    KButton(
                      key: const Key('account.viewShop'),
                      label: t.viewShop,
                      small: true,
                      variant: KButtonVariant.ghost,
                      onPressed: () => open('/shop#/s/${Uri.encodeComponent(shop.id)}'),
                    ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
        ],
        KDisclosure(
          key: const Key('account.prefs'),
          title: t.displayPrefs,
          children: [
            KField(
              label: t.language,
              child: KSegmented<String>(
                values: const ['en', 'ar'],
                labels: const ['English', 'العربية'],
                selected: ref.watch(appLanguageProvider),
                onChanged: (v) => ref.read(appLanguageProvider.notifier).set(v),
              ),
            ),
            KField(
              label: t.theme,
              child: KSegmented<ThemeMode>(
                key: const Key('account.theme'),
                values: const [ThemeMode.light, ThemeMode.dark],
                labels: [t.themeLight, t.themeDark],
                selected: ref.watch(themeModeProvider),
                onChanged: (v) => ref.read(themeModeProvider.notifier).set(v),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.lg),
        KPanel(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: AppSpacing.panel, vertical: 4),
          child: Column(
            children: [
              _Link(key: const Key('account.web'), label: t.openSellerCenter, onTap: () => open('/seller')),
              Divider(height: 1, color: k.line),
              _Link(label: t.sellerTerms, onTap: () => open('/seller-terms')),
              Divider(height: 1, color: k.line),
              _Link(label: t.privacy, onTap: () => open('/privacy')),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        KButton(
          key: const Key('account.signout'),
          label: t.signOut,
          variant: KButtonVariant.danger,
          block: true,
          onPressed: () => ref.read(sellerAccountProvider.notifier).signOut(),
        ),
      ],
    );
  }
}

class _Link extends StatelessWidget {
  const _Link({super.key, required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsetsDirectional.symmetric(vertical: 14),
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: KinanType.of(context).body(size: 14, weight: FontWeight.w600)),
          ),
          Icon(Directionality.of(context) == TextDirection.rtl ? Icons.chevron_left : Icons.chevron_right, color: context.k.muted),
        ],
      ),
    ),
  );
}
