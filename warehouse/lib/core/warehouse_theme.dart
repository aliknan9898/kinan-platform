// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// KINAN Warehouse: the shared system with jade for actions, and the burnt amber of its logo (design tokens
/// `color.app.warehouse`) for the brand.
abstract final class WhTheme {
  static ThemeData light({bool rtl = false}) => AppTheme.build(KinanColors.light, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => AppTheme.build(KinanColors.darkPalette, rtl: rtl);
}

extension WhColors on KinanColors {
  Color get amber => dark ? KinanWarehouseAccent.darkPrimary : KinanWarehouseAccent.primary;
  Color get onAmber => KinanWarehouseAccent.onPrimary;
}
