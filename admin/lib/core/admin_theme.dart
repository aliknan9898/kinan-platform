// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Admin: the shared system with jade for actions, and the graphite of its logo (design tokens
/// `color.app.admin`) for the brand and the hero card.
abstract final class AdminTheme {
  static ThemeData light({bool rtl = false}) => AppTheme.build(KinanColors.light, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(KinanColors.darkPalette, rtl: rtl);
}

extension AdminColors on KinanColors {
  Color get graphite => dark ? KinanAdminAccent.darkPrimary : KinanAdminAccent.primary;
  Color get onGraphite => KinanAdminAccent.onPrimary;
}
