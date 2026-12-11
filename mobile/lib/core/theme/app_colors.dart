// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

/// KINAN colour tokens (`docs/DESIGN_SYSTEM.md`). Features use these or the theme, never raw `Color(...)`.
///
/// Contrast: [emerald] is 3.8:1 on white, so it is used for icons, focus rings and large shapes only. Text on
/// emerald and emerald text use [emerald700] (5.5:1, WCAG AA).
abstract final class AppColors {
  static const navy = Color(0xFF0F172A);
  static const emerald = Color(0xFF059669);
  static const emerald700 = Color(0xFF047857);
  static const emerald800 = Color(0xFF065F46);
  static const emerald50 = Color(0xFFD1FAE5);

  static const background = Color(0xFFF8FAFC);
  static const surface = Color(0xFFFFFFFF);
  static const border = Color(0xFFE2E8F0);
  static const textPrimary = navy;
  static const textSecondary = Color(0xFF475569);
  static const textMuted = Color(0xFF64748B);
  static const disabled = Color(0xFF94A3B8);

  static const error = Color(0xFFDC2626);
  static const errorBackground = Color(0xFFFEE2E2);
  static const warning = Color(0xFFB45309);
  static const info = Color(0xFF2563EB);
}

/// Semantic colours that [ColorScheme] has no slot for (borders, muted text, the DDP trust badge).
class KinanColors extends ThemeExtension<KinanColors> {
  const KinanColors({
    required this.border,
    required this.textSecondary,
    required this.textMuted,
    required this.ddpBackground,
    required this.ddpForeground,
    required this.ddpIcon,
  });

  static const light = KinanColors(
    border: AppColors.border,
    textSecondary: AppColors.textSecondary,
    textMuted: AppColors.textMuted,
    ddpBackground: AppColors.emerald50,
    ddpForeground: AppColors.emerald800,
    ddpIcon: AppColors.emerald,
  );

  final Color border;
  final Color textSecondary;
  final Color textMuted;
  final Color ddpBackground;
  final Color ddpForeground;
  final Color ddpIcon;

  /// The theme's tokens, or [light] when a test pumps a widget without the KINAN theme.
  static KinanColors of(BuildContext context) => Theme.of(context).extension<KinanColors>() ?? light;

  @override
  KinanColors copyWith({
    Color? border,
    Color? textSecondary,
    Color? textMuted,
    Color? ddpBackground,
    Color? ddpForeground,
    Color? ddpIcon,
  }) => KinanColors(
    border: border ?? this.border,
    textSecondary: textSecondary ?? this.textSecondary,
    textMuted: textMuted ?? this.textMuted,
    ddpBackground: ddpBackground ?? this.ddpBackground,
    ddpForeground: ddpForeground ?? this.ddpForeground,
    ddpIcon: ddpIcon ?? this.ddpIcon,
  );

  @override
  KinanColors lerp(KinanColors? other, double t) {
    if (other == null) return this;
    return KinanColors(
      border: Color.lerp(border, other.border, t)!,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      ddpBackground: Color.lerp(ddpBackground, other.ddpBackground, t)!,
      ddpForeground: Color.lerp(ddpForeground, other.ddpForeground, t)!,
      ddpIcon: Color.lerp(ddpIcon, other.ddpIcon, t)!,
    );
  }
}
