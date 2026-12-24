// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/ui/kinan_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'l10n/account_localizations.dart';

/// Facebook and WhatsApp as small round icons, under the Google and Apple buttons. A null callback hides its icon; with
/// neither, the row takes no room.
class SocialIconsRow extends StatelessWidget {
  const SocialIconsRow({super.key, this.onFacebook, this.onWhatsApp, this.enabled = true, this.padding = EdgeInsets.zero});

  final VoidCallback? onFacebook, onWhatsApp;
  final bool enabled;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    if (onFacebook == null && onWhatsApp == null) return const SizedBox.shrink();
    final t = AccountLocalizations.of(context);
    return Padding(
      padding: padding,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        spacing: 16,
        children: [
          if (onFacebook case final open?)
            _RoundIcon(
              key: const Key('signin.facebook'),
              icon: KinanIcon.facebook,
              color: const Color(0xFF1877F2),
              label: t.continueWithFacebook,
              onTap: enabled ? open : null,
            ),
          if (onWhatsApp case final open?)
            _RoundIcon(
              key: const Key('signin.whatsapp'),
              icon: KinanIcon.whatsapp,
              color: AppColors.whatsapp,
              label: t.continueWithWhatsApp,
              onTap: enabled ? open : null,
            ),
        ],
      ),
    );
  }
}

/// White in the dark theme too, like the Google button.
class _RoundIcon extends StatelessWidget {
  const _RoundIcon({super.key, required this.icon, required this.color, required this.label, required this.onTap});
  final KinanIcon icon;
  final Color color;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: label,
    excludeFromSemantics: true,
    child: Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      child: Opacity(
        opacity: onTap == null ? .5 : 1,
        child: SizedBox.square(
          dimension: 48, // the smallest comfortable touch target
          child: Material(
            color: Colors.white,
            shape: const CircleBorder(side: BorderSide(color: Color(0xFFDADCE0))),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onTap,
              child: Center(child: KIcon(icon, size: 26, color: color)),
            ),
          ),
        ),
      ),
    ),
  );
}
