// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

/// KINAN colour tokens — copied value for value from the website's design system (`public/assets/kinan.css`,
/// `:root` and `:root[data-theme="dark"]`), which is the source of truth (`docs/DESIGN_SYSTEM.md`).
/// "Jade for actions, marigold for prices, navy ink on white."
///
/// Features read the active palette with `KinanColors.of(context)` (light or dark). [AppColors] keeps the light
/// values as compile-time constants for the few places that cannot read the theme (native splash, notifications).
abstract final class AppColors {
  static const paper = Color(0xFFFFFFFF);
  static const surface = Color(0xFFFFFFFF);
  static const ink = Color(0xFF172923);
  static const ink2 = Color(0xFF4A5170);
  static const muted = Color(0xFF6B7290);
  static const line = Color(0xFFE1E5EE);
  static const jade = Color(0xFF036747);
  static const jadeInk = Color(0xFFFFFFFF);
  static const jadeSoft = Color(0xFFE8F3EC);
  static const marigold = Color(0xFFFFBD00);
  static const marigoldInk = Color(0xFF2A1F00);
  static const ok = Color(0xFF1F7A4D);
  static const warn = Color(0xFF9A6400);
  static const bad = Color(0xFFB42318);
  static const chip = Color(0xFFECEFF5);
  static const soft = Color(0xFFF3F1EC);

  // Dark palette (`:root[data-theme="dark"]`); ok / warn / bad / marigold are shared with light on the website.
  static const darkPaper = Color(0xFF0F1428);
  static const darkSurface = Color(0xFF171D36);
  static const darkInk = Color(0xFFEEF0F7);
  static const darkInk2 = Color(0xFFC1C6DA);
  static const darkMuted = Color(0xFF9097B3);
  static const darkLine = Color(0xFF2A3150);
  static const darkJade = Color(0xFF2FB293);
  static const darkJadeInk = Color(0xFF04221B);
  static const darkJadeSoft = Color(0xFF123A33);
  static const darkChip = Color(0xFF222A47);
  static const darkSoft = Color(0xFF1D2441);

  /// Fixed accents the website hard-codes (not theme tokens): deal red, rating star, favourite heart, WhatsApp.
  static const deal = Color(0xFFE0352B);
  static const star = Color(0xFFF5A524);
  static const heart = Color(0xFFE5484D);
  static const whatsapp = Color(0xFF25D366);
  static const disabled = Color(0xFF94A3B8);

  // Names used by earlier app code, mapped onto the website tokens.
  static const navy = ink;
  static const emerald = jade;
  static const emerald700 = jade;
  static const emerald800 = jade;
  static const emerald50 = jadeSoft;
  static const background = paper;
  static const border = line;
  static const textPrimary = ink;
  static const textSecondary = ink2;
  static const textMuted = muted;
  static const error = bad;
  static const errorBackground = Color(0xFFFBE9E7);
  static const warning = warn;
}

/// The active palette (light or dark) as a theme extension: every token of `kinan.css`.
class KinanColors extends ThemeExtension<KinanColors> {
  const KinanColors({
    required this.paper,
    required this.surface,
    required this.ink,
    required this.ink2,
    required this.muted,
    required this.line,
    required this.jade,
    required this.jadeInk,
    required this.jadeSoft,
    required this.marigold,
    required this.marigoldInk,
    required this.ok,
    required this.warn,
    required this.bad,
    required this.chip,
    required this.soft,
    required this.dark,
  });

  static const light = KinanColors(
    paper: AppColors.paper,
    surface: AppColors.surface,
    ink: AppColors.ink,
    ink2: AppColors.ink2,
    muted: AppColors.muted,
    line: AppColors.line,
    jade: AppColors.jade,
    jadeInk: AppColors.jadeInk,
    jadeSoft: AppColors.jadeSoft,
    marigold: AppColors.marigold,
    marigoldInk: AppColors.marigoldInk,
    ok: AppColors.ok,
    warn: AppColors.warn,
    bad: AppColors.bad,
    chip: AppColors.chip,
    soft: AppColors.soft,
    dark: false,
  );

  static const darkPalette = KinanColors(
    paper: AppColors.darkPaper,
    surface: AppColors.darkSurface,
    ink: AppColors.darkInk,
    ink2: AppColors.darkInk2,
    muted: AppColors.darkMuted,
    line: AppColors.darkLine,
    jade: AppColors.darkJade,
    jadeInk: AppColors.darkJadeInk,
    jadeSoft: AppColors.darkJadeSoft,
    marigold: AppColors.marigold,
    marigoldInk: AppColors.marigoldInk,
    ok: AppColors.ok,
    warn: AppColors.warn,
    bad: AppColors.bad,
    chip: AppColors.darkChip,
    soft: AppColors.darkSoft,
    dark: true,
  );

  final Color paper;
  final Color surface;
  final Color ink;
  final Color ink2;
  final Color muted;
  final Color line;
  final Color jade;
  final Color jadeInk;
  final Color jadeSoft;
  final Color marigold;
  final Color marigoldInk;
  final Color ok;
  final Color warn;
  final Color bad;
  final Color chip;
  final Color soft;
  final bool dark;

  // Earlier names (kept so older widgets and tests read the same tokens).
  Color get border => line;
  Color get textSecondary => ink2;
  Color get textMuted => muted;
  Color get ddpBackground => jadeSoft;
  Color get ddpForeground => jade;
  Color get ddpIcon => jade;

  /// `color-mix(in srgb, <tone> N%, transparent)` used by the website's status pills.
  Color tint(Color tone, double fraction) => tone.withValues(alpha: fraction);

  /// `--shadow`: `0 1px 2px rgba(20,27,58,.06), 0 8px 24px -12px rgba(20,27,58,.18)` (dark: .3 / .5 black).
  List<BoxShadow> get shadow => dark
      ? const [
          BoxShadow(color: Color(0x4D000000), offset: Offset(0, 1), blurRadius: 2),
          BoxShadow(color: Color(0x80000000), offset: Offset(0, 8), blurRadius: 24, spreadRadius: -12),
        ]
      : const [
          BoxShadow(color: Color(0x0F141B3A), offset: Offset(0, 1), blurRadius: 2),
          BoxShadow(color: Color(0x2E141B3A), offset: Offset(0, 8), blurRadius: 24, spreadRadius: -12),
        ];

  /// The theme's tokens, or [light] when a test pumps a widget without the KINAN theme.
  static KinanColors of(BuildContext context) => Theme.of(context).extension<KinanColors>() ?? light;

  @override
  KinanColors copyWith({Color? jade, Color? jadeInk, Color? jadeSoft, Color? surface}) => KinanColors(
    paper: paper,
    surface: surface ?? this.surface,
    ink: ink,
    ink2: ink2,
    muted: muted,
    line: line,
    jade: jade ?? this.jade,
    jadeInk: jadeInk ?? this.jadeInk,
    jadeSoft: jadeSoft ?? this.jadeSoft,
    marigold: marigold,
    marigoldInk: marigoldInk,
    ok: ok,
    warn: warn,
    bad: bad,
    chip: chip,
    soft: soft,
    dark: dark,
  );

  @override
  KinanColors lerp(KinanColors? other, double t) {
    if (other == null) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return KinanColors(
      paper: l(paper, other.paper),
      surface: l(surface, other.surface),
      ink: l(ink, other.ink),
      ink2: l(ink2, other.ink2),
      muted: l(muted, other.muted),
      line: l(line, other.line),
      jade: l(jade, other.jade),
      jadeInk: l(jadeInk, other.jadeInk),
      jadeSoft: l(jadeSoft, other.jadeSoft),
      marigold: l(marigold, other.marigold),
      marigoldInk: l(marigoldInk, other.marigoldInk),
      ok: l(ok, other.ok),
      warn: l(warn, other.warn),
      bad: l(bad, other.bad),
      chip: l(chip, other.chip),
      soft: l(soft, other.soft),
      dark: t < 0.5 ? dark : other.dark,
    );
  }
}

extension KinanColorsContext on BuildContext {
  /// Shorthand: `context.k.jade`.
  KinanColors get k => KinanColors.of(this);
}
