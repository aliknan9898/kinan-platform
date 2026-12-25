// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';

/// The colours that stay the same in light and dark: reels sit on a dark stage (`public/assets/reels.css` `:root`).
abstract final class Stage {
  static const background = Color(0xFF07131F);
  static const accent = Color(0xFF38BDF8);
  static const primary = Color(0xFF0279B7);
  static const sky = Color(0xFF0284C7);
  static const gold = Color(0xFFFFBD00);
  static const goldInk = Color(0xFF0B1B2B);
  static const danger = Color(0xFFC0261D);
  static const glass = Color(0x4707192C);
  static const glassStrong = Color(0xD107192C);
  static const glassLine = Color(0x38FFFFFF);
  static const text = Color(0xFFF1F5F3);
  static const textSoft = Color(0xFFB5C4D2);
}

/// Sheets, sign-in and settings follow the light or dark theme.
abstract final class ReelsTheme {
  static final lightColors = _of(
    KinanColors.light,
    paper: const Color(0xFFF5F9FC),
    surface: Colors.white,
    ink: const Color(0xFF0B1B2B),
    muted: const Color(0xFF4E5D6C),
    hair: const Color(0xFFE2E8F0),
    control: const Color(0xFF7C8A99),
    soft: const Color(0xFFE0F2FE),
    softInk: const Color(0xFF0C4A6E),
    bad: Stage.danger,
  );
  static final darkColors = _of(
    KinanColors.darkPalette,
    paper: Stage.background,
    surface: const Color(0xFF0E1E2E),
    ink: const Color(0xFFF1F6FA),
    muted: const Color(0xFF9DB0C2),
    hair: const Color(0xFF1C2E40),
    control: const Color(0xFF6B7F93),
    soft: const Color(0xFF0C2A3B),
    softInk: const Color(0xFF7DD3FC),
    // The website's red is hard to read on the dark sheet (2.7:1); this one is 6.9:1.
    bad: const Color(0xFFFF9B94),
  );

  static KinanColors _of(
    KinanColors k, {
    required Color paper,
    required Color surface,
    required Color ink,
    required Color muted,
    required Color hair,
    required Color control,
    required Color soft,
    required Color softInk,
    required Color bad,
  }) => KinanColors(
    paper: paper,
    surface: surface,
    ink: ink,
    ink2: ink,
    muted: muted,
    line: hair,
    jade: Stage.primary,
    jadeInk: Colors.white,
    jadeSoft: soft,
    marigold: Stage.gold,
    marigoldInk: Stage.goldInk,
    ok: k.ok,
    warn: k.warn,
    bad: bad,
    chip: paper,
    soft: soft,
    jadeText: softInk,
    marigoldSoft: k.marigoldSoft,
    marigoldText: k.marigoldText,
    dangerFill: k.dangerFill,
    lineControl: control,
    overlay: k.overlay,
    info: softInk,
    dark: k.dark,
    ownObjects: const {'offline', 'search', 'waiting'},
  );

  static ThemeData light({bool rtl = false}) => _build(lightColors, rtl);
  static ThemeData dark({bool rtl = false}) => _build(darkColors, rtl);

  static ThemeData _build(KinanColors k, bool rtl) {
    final base = AppTheme.build(k, rtl: rtl);
    return base.copyWith(
      snackBarTheme: base.snackBarTheme.copyWith(
        backgroundColor: k.surface,
        contentTextStyle: base.textTheme.bodyMedium?.copyWith(color: k.ink, fontWeight: FontWeight.w600),
        actionTextColor: k.dark ? Stage.accent : Stage.primary,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      bottomSheetTheme: base.bottomSheetTheme.copyWith(
        backgroundColor: k.surface,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
        constraints: const BoxConstraints(maxWidth: 560),
      ),
    );
  }

  /// White status-bar icons over the reels.
  static const overlay = SystemUiOverlayStyle.light;
}
