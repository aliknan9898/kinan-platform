// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Ship wears the navy of its logo (design tokens `color.app.ship`); its grounds, lines and
/// text lean the same way, as on the website (`public/assets/kinan.css` `data-app="ship"`).
abstract final class ShipTheme {
  static const _own = {'booked', 'scale', 'search', 'van'};
  static final lightColors = KinanColors.light.copyWith(
    jade: KinanShipAccent.primary,
    jadeInk: KinanShipAccent.onPrimary,
    jadeSoft: KinanShipAccent.soft,
    jadeText: KinanShipAccent.primary,
    paper: const Color(0xFFE9EFF7),
    ink: const Color(0xFF10264D),
    ink2: const Color(0xFF2F4468),
    muted: const Color(0xFF4C5D7A),
    line: const Color(0xFFCCD8E9),
    lineControl: const Color(0xFF6F82A0),
    chip: const Color(0xFFF1F5FB),
    soft: const Color(0xFFF1F5FB),
    ownObjects: _own,
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: KinanShipAccent.darkPrimary,
    jadeInk: KinanShipAccent.onPrimary,
    jadeSoft: KinanShipAccent.darkSoft,
    jadeText: KinanShipAccent.darkText,
    paper: const Color(0xFF0A1120),
    surface: const Color(0xFF111C31),
    ink2: const Color(0xFFCBD6E8),
    muted: const Color(0xFF9DB0CD),
    line: const Color(0xFF24344F),
    lineControl: const Color(0xFF6D83A8),
    chip: const Color(0xFF182640),
    soft: const Color(0xFF182640),
    ownObjects: _own,
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
