// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Ship wears the navy of its logo (design tokens `color.app.ship`); everything else is the shared system.
abstract final class ShipTheme {
  static const _own = {'booked', 'van'};
  static final lightColors = KinanColors.light.copyWith(
    jade: KinanShipAccent.primary,
    jadeInk: KinanShipAccent.onPrimary,
    jadeSoft: KinanShipAccent.soft,
    jadeText: KinanShipAccent.primary,
    ownObjects: _own,
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: KinanShipAccent.darkPrimary,
    jadeInk: KinanShipAccent.onPrimary,
    jadeSoft: KinanShipAccent.darkSoft,
    jadeText: KinanShipAccent.darkText,
    ownObjects: _own,
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
