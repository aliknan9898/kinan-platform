// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_3d.dart';
import 'package:material_ui/material_ui.dart';

/// The warehouse has its own royal blue on the header, the actions and the whole background (`public/warehouse.html`
/// `:root`), and controls sized for gloves and hand scanners (56 px, 2 px borders).
abstract final class WarehouseTheme {
  static const navLight = Color(0xFF1D4ED8);
  static const navDark = Color(0xFF122A6B);
  static const control = 56.0;

  static final lightColors = _of(
    KinanColors.light,
    paper: const Color(0xFFE8EEFD),
    surface: Colors.white,
    ink: const Color(0xFF172923),
    muted: const Color(0xFF4B5A73),
    line: const Color(0xFFB7C4E2),
    control: const Color(0xFF6C7DA5),
    accent: const Color(0xFF1D4ED8),
    accentInk: Colors.white,
    accentSoft: const Color(0xFFE8EEFD),
    chip: const Color(0xFFE3EAFA),
    ok: const Color(0xFF1F7A4D),
    warn: const Color(0xFF8F5B00),
    bad: const Color(0xFFC0261D),
  );
  static final darkColors = _of(
    KinanColors.darkPalette,
    paper: const Color(0xFF0A1022),
    surface: const Color(0xFF121A30),
    ink: const Color(0xFFF1F4FB),
    muted: const Color(0xFFA3B1CD),
    line: const Color(0xFF3C4A6E),
    control: const Color(0xFF6C7DA5),
    accent: const Color(0xFF8FB0FF),
    accentInk: const Color(0xFF081433),
    accentSoft: const Color(0xFF172550),
    chip: const Color(0xFF1A2440),
    ok: const Color(0xFF79D9A8),
    warn: const Color(0xFFF5CA73),
    bad: const Color(0xFFFF9B94),
  );

  static KinanColors _of(
    KinanColors k, {
    required Color paper,
    required Color surface,
    required Color ink,
    required Color muted,
    required Color line,
    required Color control,
    required Color accent,
    required Color accentInk,
    required Color accentSoft,
    required Color chip,
    required Color ok,
    required Color warn,
    required Color bad,
  }) => KinanColors(
    paper: paper,
    surface: surface,
    ink: ink,
    ink2: ink,
    muted: muted,
    line: line,
    jade: accent,
    jadeInk: accentInk,
    jadeSoft: accentSoft,
    marigold: k.marigold,
    marigoldInk: k.marigoldInk,
    ok: ok,
    warn: warn,
    bad: bad,
    chip: chip,
    soft: accentSoft,
    jadeText: accent,
    marigoldSoft: k.marigoldSoft,
    marigoldText: k.marigoldText,
    dangerFill: k.dangerFill,
    lineControl: control,
    overlay: k.overlay,
    info: accent,
    dark: k.dark,
    ownObjects: const {'inspect', 'label', 'offline', 'pack', 'search', 'shelf', 'van'},
  );

  /// The blue of the website's header in both modes: the light blue of dark mode is too pale for white text.
  static const bandFill = Color(0xFF1D4ED8);

  static ThemeData light({bool rtl = false}) => _build(lightColors, navLight, rtl);
  static ThemeData dark({bool rtl = false}) => _build(darkColors, navDark, rtl);

  static ThemeData _build(KinanColors k, Color nav, bool rtl) {
    final base = AppTheme.build(k, rtl: rtl);
    OutlineInputBorder border(Color c, [double w = 2]) => KSunkenBorder(
      shade: k.dark ? const Color(0x59000000) : const Color(0x1F172923),
      borderRadius: AppRadius.sm,
      borderSide: BorderSide(color: c, width: w),
    );
    return base.copyWith(
      appBarTheme: base.appBarTheme.copyWith(
        backgroundColor: nav,
        foregroundColor: Colors.white,
        shape: const Border(),
        titleTextStyle: base.appBarTheme.titleTextStyle?.copyWith(color: Colors.white),
        systemOverlayStyle: SystemUiOverlayStyle.light,
      ),
      inputDecorationTheme: base.inputDecorationTheme.copyWith(
        contentPadding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 16),
        constraints: const BoxConstraints(minHeight: control),
        border: border(k.lineControl),
        enabledBorder: border(k.lineControl),
        focusedBorder: border(k.jade, 3),
      ),
    );
  }
}
