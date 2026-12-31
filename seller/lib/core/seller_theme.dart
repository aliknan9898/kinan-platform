// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Seller wears the purple of its logo (design tokens `color.app.seller`); its grounds, lines and
/// text lean the same way, as on the website (`public/assets/kinan.css` `data-app="seller"`).
abstract final class SellerTheme {
  static const _own = {'addproduct', 'catalogue', 'identity', 'neworder', 'payout', 'search', 'security', 'store', 'waiting'};
  static final lightColors = KinanColors.light.copyWith(
    jade: KinanSellerAccent.primary,
    jadeInk: KinanSellerAccent.onPrimary,
    jadeSoft: KinanSellerAccent.soft,
    jadeText: KinanSellerAccent.primary,
    paper: const Color(0xFFF1ECFA),
    ink: const Color(0xFF2B2050),
    ink2: const Color(0xFF44386A),
    muted: const Color(0xFF564B6D),
    line: const Color(0xFFDCD3EE),
    lineControl: const Color(0xFF84789F),
    chip: const Color(0xFFF6F2FC),
    soft: const Color(0xFFF6F2FC),
    ownObjects: _own,
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: KinanSellerAccent.darkPrimary,
    jadeInk: KinanSellerAccent.onPrimary,
    jadeSoft: KinanSellerAccent.darkSoft,
    jadeText: KinanSellerAccent.darkText,
    paper: const Color(0xFF120C20),
    surface: const Color(0xFF1D1530),
    ink2: const Color(0xFFD6CDEA),
    muted: const Color(0xFFB0A5C9),
    line: const Color(0xFF362A54),
    lineControl: const Color(0xFF85779F),
    chip: const Color(0xFF281E40),
    soft: const Color(0xFF281E40),
    ownObjects: _own,
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}
