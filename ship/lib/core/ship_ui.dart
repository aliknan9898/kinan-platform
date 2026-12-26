// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/ship_localizations.dart';

/// The website's brand: the navy Kinan bag + "KINAN Ship" (public/ship.html `.brand`).
class ShipBrand extends StatelessWidget {
  const ShipBrand({super.key});

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    final style = TextStyle(
      fontFamily: KinanFonts.display,
      fontFamilyFallback: KinanFonts.bodyFallback,
      fontWeight: FontWeight.w700,
      fontSize: 20,
      height: 1.1,
      color: k.ink,
    );
    return Semantics(
      label: ShipLocalizations.of(context).appTitle,
      header: true,
      child: ExcludeSemantics(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            // The brand stays "KINAN Ship" left to right in Arabic too, like the website (dir="ltr").
            textDirection: TextDirection.ltr,
            children: [
              ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.asset('assets/images/logo-ship.png', width: 32, height: 32)),
              const SizedBox(width: 8),
              Text('KINAN', style: style, textScaler: TextScaler.noScaling),
              const SizedBox(width: 6),
              Text(
                ShipLocalizations.of(context).brandShip,
                style: style.copyWith(color: k.jadeText),
                textScaler: TextScaler.noScaling,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// `.shipfoot`: the company line under every page.
class ShipFooter extends StatelessWidget {
  const ShipFooter({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.only(top: AppSpacing.xl),
    child: Text(
      ShipLocalizations.of(context).footer,
      style: KinanType.of(context).body(size: 12, color: context.k.muted),
      textAlign: TextAlign.start,
    ),
  );
}
