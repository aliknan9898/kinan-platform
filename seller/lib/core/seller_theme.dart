// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Seller wears the purple of its logo (design tokens `color.app.seller`); everything else is the shared system.
abstract final class SellerTheme {
  static const _own = {'addproduct', 'identity', 'neworder', 'payout', 'search', 'security', 'store', 'waiting'};
  static final lightColors = KinanColors.light.copyWith(
    jade: KinanSellerAccent.primary,
    jadeInk: KinanSellerAccent.onPrimary,
    jadeSoft: KinanSellerAccent.soft,
    jadeText: KinanSellerAccent.primary,
    ownObjects: _own,
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: KinanSellerAccent.darkPrimary,
    jadeInk: KinanSellerAccent.onPrimary,
    jadeSoft: KinanSellerAccent.darkSoft,
    jadeText: KinanSellerAccent.darkText,
    ownObjects: _own,
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
