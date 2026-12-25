// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/warehouse_localizations.dart';
import 'warehouse_theme.dart';

/// The website's brand: the Kinan bag on white, "KINAN" and "Warehouse" (`public/warehouse.html` `.brand`).
class WarehouseBrand extends StatelessWidget {
  const WarehouseBrand({super.key, this.onNav = true});

  /// On the blue header (white text) or on a card.
  final bool onNav;

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final ink = onNav ? Colors.white : context.k.ink;
    return Semantics(
      label: t.appTitle,
      header: true,
      child: ExcludeSemantics(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              ClipRRect(
                borderRadius: AppRadius.sm,
                child: ColoredBox(color: Colors.white, child: Image.asset('assets/images/logo-warehouse.png', width: 32, height: 32)),
              ),
              const SizedBox(width: 8),
              Text(
                'KINAN',
                textScaler: TextScaler.noScaling,
                style: TextStyle(
                  fontFamily: KinanFonts.display,
                  fontWeight: FontWeight.w700,
                  fontSize: 21,
                  letterSpacing: -.6,
                  height: 1.1,
                  color: ink,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                t.brandName,
                textScaler: TextScaler.noScaling,
                style: KinanType.of(context)
                    .body(size: 13, weight: FontWeight.w500, color: onNav ? Colors.white.withValues(alpha: .88) : context.k.muted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class WarehouseFooter extends StatelessWidget {
  const WarehouseFooter({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.xl),
    child: Text(
      WarehouseLocalizations.of(context).footer,
      style: KinanType.of(context).body(size: 12, color: context.k.muted),
      textAlign: TextAlign.center,
    ),
  );
}

/// `.btn` at the warehouse's size: 56 px, 700 16px, radius 10; `ghost`: 2 px border.
class WhButton extends StatelessWidget {
  const WhButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.ghost = false,
    this.busy = false,
    this.block = false,
    this.icon,
  });
  final String label;
  final VoidCallback? onPressed;
  final bool ghost, busy, block;
  final IconData? icon;

  /// Gold on the filled key, as on the website; the colour of the words where those are dark.
  static Color _glyph(Color fg) => fg.computeLuminance() > .5 ? const Color(0xFFFFD257) : fg;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final fg = ghost ? k.ink : k.jadeInk;
    final enabled = onPressed != null && !busy;
    final button = Semantics(
      button: true,
      enabled: enabled,
      child: Opacity(
        opacity: enabled ? 1 : .6,
        child: KKey3d(
          edge: !enabled
              ? null
              : ghost
              ? k.lineControl
              : k.keyEdge(k.jade),
          radius: BorderRadius.circular(10),
          child: Material(
            color: ghost ? k.surface : k.jade,
            clipBehavior: Clip.antiAlias,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: ghost ? BorderSide(color: k.line, width: 2) : BorderSide.none,
            ),
            child: InkWell(
              onTap: enabled ? onPressed : null,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: WarehouseTheme.control),
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 20, vertical: 12),
                  child: Row(
                    mainAxisSize: block ? MainAxisSize.max : MainAxisSize.min,
                    mainAxisAlignment: MainAxisAlignment.center,
                    spacing: 8,
                    children: [
                      if (busy)
                        SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
                      else if (icon != null)
                        Icon(icon, size: 22, color: ghost ? fg : _glyph(fg))
                      else
                        KActionIcon(KActionLook.of(label), size: 24, on: ghost ? null : _glyph(fg)),
                      Flexible(
                        child: Text(
                          label,
                          textAlign: TextAlign.center,
                          style: KinanType.of(context).body(size: 16, weight: FontWeight.w700, color: fg, height: 1.25),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return button;
  }
}

/// A number or code that always reads left to right (tracking numbers, order references).
class Code extends StatelessWidget {
  const Code(this.text, {super.key, this.size = 14, this.color});
  final String text;
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) => Text(
    text,
    textDirection: TextDirection.ltr,
    style: TextStyle(fontFamily: 'monospace', fontSize: size, fontWeight: FontWeight.w600, color: color ?? context.k.ink, height: 1.4),
  );
}

/// The browser's `confirm()`: true only when the person agrees.
Future<bool> askConfirm(BuildContext context, String message, {String? yes}) async {
  final t = WarehouseLocalizations.of(context);
  return await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          content: Text(message),
          actions: [
            KButton(
              key: const Key('confirm.no'),
              label: t.cancel,
              variant: KButtonVariant.ghost,
              onPressed: () => Navigator.of(c).pop(false),
            ),
            KButton(key: const Key('confirm.yes'), label: yes ?? t.yes, onPressed: () => Navigator.of(c).pop(true)),
          ],
        ),
      ) ??
      false;
}
