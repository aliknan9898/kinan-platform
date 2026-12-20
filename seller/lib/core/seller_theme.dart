// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

/// Seller Center wears the colours of its app icon (public/seller.html `:root`): deep blue with the Kinan marigold
/// dot; everything else is the shop's design system.
abstract final class SellerTheme {
  static final lightColors = KinanColors.light.copyWith(
    jade: const Color(0xFF48278C),
    jadeInk: const Color(0xFFFFFFFF),
    jadeSoft: const Color(0xFFEEE9FB),
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: const Color(0xFF5E38AB),
    jadeInk: const Color(0xFFFFFFFF),
    jadeSoft: const Color(0xFF2A2150),
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
