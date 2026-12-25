// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Admin wears the graphite of its logo (design tokens `color.app.admin`); everything else is the shared system.
abstract final class AdminTheme {
  static const _own = {'bell', 'booked', 'identity', 'neworder', 'parcel', 'payout', 'search', 'security', 'store'};
  static final lightColors = KinanColors.light.copyWith(
    jade: KinanAdminAccent.primary,
    jadeInk: KinanAdminAccent.onPrimary,
    jadeSoft: KinanAdminAccent.soft,
    jadeText: KinanAdminAccent.primary,
    ownObjects: _own,
  );
  static final darkColors = KinanColors.darkPalette.copyWith(
    jade: const Color(0xFF3C5A4F),
    jadeInk: KinanAdminAccent.onPrimary,
    jadeSoft: KinanAdminAccent.darkSoft,
    jadeText: KinanAdminAccent.darkText,
    ownObjects: _own,
  );

  static ThemeData light({bool rtl = false}) => AppTheme.build(lightColors, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(darkColors, rtl: rtl);
}

extension AdminColors on KinanColors {
  Color get graphite => dark ? KinanAdminAccent.darkPrimary : KinanAdminAccent.primary;
  Color get onGraphite => KinanAdminAccent.onPrimary;
}
