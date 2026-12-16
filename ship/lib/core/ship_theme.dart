// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

/// Kinan Ship is navy, as the Seller Center is purple (public/assets/ship.css `:root`): same logo, one colour per app;
/// everything else is the shop's design system.
abstract final class ShipTheme {
  static final lightColors = KinanColors.light.copyWith(
    jade: const Color(0xFF10264D),
    jadeInk: const Color(0xFFFFFFFF),
    jadeSoft: const Color(0xFFE7ECF5),
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: const Color(0xFF9DBCF2),
    jadeInk: const Color(0xFF0B1730),
    jadeSoft: const Color(0xFF1F2F55),
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
