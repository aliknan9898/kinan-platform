// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import 'kinan_tokens.g.dart';

/// KINAN colour tokens — generated values from `design/tokens/kinan-design-tokens.json` (design system v2), the
/// same source as the website's `public/assets/kinan.css`. "Jade for actions, marigold for prices, graphite ink."
///
/// Features read the active palette with `KinanColors.of(context)` (light or dark). [AppColors] keeps the light
/// values as compile-time constants for the few places that cannot read the theme (native splash, notifications).
abstract final class AppColors {
  static const paper = KinanLightTokens.bg;
  static const surface = KinanLightTokens.surface;
  static const ink = KinanLightTokens.ink;
  static const ink2 = KinanLightTokens.inkSecondary;
  static const muted = KinanLightTokens.muted;
  static const line = KinanLightTokens.line;
  static const lineControl = KinanLightTokens.lineControl;
  static const jade = KinanLightTokens.primary;
  static const jadeInk = KinanLightTokens.onPrimary;
  static const jadeSoft = KinanLightTokens.primarySoft;
  static const jadeText = KinanLightTokens.primaryText;
  static const marigold = KinanLightTokens.accent;
  static const marigoldInk = KinanLightTokens.onAccent;
  static const marigoldSoft = KinanLightTokens.accentSoft;
  static const marigoldText = KinanLightTokens.accentInk;
  static const ok = KinanLightTokens.ok;
  static const warn = KinanLightTokens.warn;

  /// Error/danger TEXT (white on it 5.94:1).
  static const bad = KinanLightTokens.errorText;
  static const dangerFill = KinanLightTokens.dangerFill;
  static const info = KinanLightTokens.info;
  static const chip = KinanLightTokens.surface2;
  static const soft = KinanLightTokens.editorial;
  static const overlay = KinanLightTokens.overlay;

  // Dark palette.
  static const darkPaper = KinanDarkTokens.bg;
  static const darkSurface = KinanDarkTokens.surface;
  static const darkInk = KinanDarkTokens.ink;
  static const darkInk2 = KinanDarkTokens.inkSecondary;
  static const darkMuted = KinanDarkTokens.muted;
  static const darkLine = KinanDarkTokens.line;
  static const darkLineControl = KinanDarkTokens.lineControl;

  /// Fill for primary buttons (white label 5.14:1). Use [darkJadeText] for jade text and icons.
  static const darkJade = KinanDarkTokens.primary;
  static const darkJadeInk = KinanDarkTokens.onPrimary;
  static const darkJadeSoft = KinanDarkTokens.primarySoft;
  static const darkJadeText = KinanDarkTokens.primaryText;
  static const darkChip = KinanDarkTokens.surface2;
  static const darkSoft = KinanDarkTokens.editorial;

  /// Fixed accents (not theme tokens). [deal] is for icons/illustrations only — never behind white text.
  static const deal = KinanLightTokens.error;
  static const star = Color(0xFFF5A524);
  static const heart = Color(0xFFE5484D);
  static const whatsapp = Color(0xFF25D366);
  static const disabled = Color(0xFF94A3B8);

  // Names used by earlier app code, mapped onto the tokens.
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
  static const errorBackground = KinanLightTokens.errorSoft;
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
    required this.jadeText,
    required this.marigoldSoft,
    required this.marigoldText,
    required this.dangerFill,
    required this.lineControl,
    required this.overlay,
    required this.info,
    required this.dark,
    this.ownObjects = const {},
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
    jadeText: AppColors.jadeText,
    marigoldSoft: AppColors.marigoldSoft,
    marigoldText: AppColors.marigoldText,
    dangerFill: AppColors.dangerFill,
    lineControl: AppColors.lineControl,
    overlay: AppColors.overlay,
    info: AppColors.info,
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
    ok: KinanDarkTokens.ok,
    warn: KinanDarkTokens.warn,
    bad: KinanDarkTokens.errorText,
    chip: AppColors.darkChip,
    soft: AppColors.darkSoft,
    jadeText: AppColors.darkJadeText,
    marigoldSoft: KinanDarkTokens.accentSoft,
    marigoldText: KinanDarkTokens.accentInk,
    dangerFill: KinanDarkTokens.dangerFill,
    lineControl: AppColors.darkLineControl,
    overlay: KinanDarkTokens.overlay,
    info: KinanDarkTokens.info,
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

  /// Jade for text, links and icons (equals [jade] in light mode; a lighter jade in dark mode).
  final Color jadeText;
  final Color marigoldSoft;
  final Color marigoldText;

  /// Fill behind white text for destructive buttons (#c0261d in both modes).
  final Color dangerFill;

  /// Essential control borders (>= 3:1).
  final Color lineControl;
  final Color overlay;
  final Color info;
  final bool dark;

  /// The 3D objects this app holds painted in its own logo colour (`assets/objects/` of the app). The others are the
  /// shared ones.
  final Set<String> ownObjects;

  // Earlier names (kept so older widgets and tests read the same tokens).
  Color get border => line;
  Color get textSecondary => ink2;
  Color get textMuted => muted;

  /// DDP badge: marigold with graphite ink (9.09:1) in both modes.
  Color get ddpBackground => KinanDdp.badgeBg;
  Color get ddpForeground => KinanDdp.badgeInk;
  Color get ddpIcon => KinanDdp.badgeInk;

  /// `color-mix(in srgb, <tone> N%, transparent)` used by the website's status pills.
  Color tint(Color tone, double fraction) => tone.withValues(alpha: fraction);

  /// Kinan 3D design: a panel stands on a thin edge with a soft shadow under it.
  List<BoxShadow> get raised => dark
      ? const [BoxShadow(color: Color(0x8C000000), offset: Offset(0, 3))]
      : [
          BoxShadow(color: line, offset: const Offset(0, 3)),
          const BoxShadow(color: Color(0x1F172923), offset: Offset(0, 12), blurRadius: 18, spreadRadius: -8),
        ];

  /// The darker edge under a button filled with [fill].
  Color keyEdge(Color fill) => Color.lerp(fill, const Color(0xFF000000), .38)!;

  /// Card shadow: light `0 1px 2px rgba(23,41,35,.06), 0 4px 12px rgba(23,41,35,.05)`; dark is a 1px line ring.
  List<BoxShadow> get shadow => dark
      ? const [BoxShadow(color: KinanDarkTokens.line, spreadRadius: 1)]
      : const [
          BoxShadow(color: Color(0x0F172923), offset: Offset(0, 1), blurRadius: 2),
          BoxShadow(color: Color(0x0D172923), offset: Offset(0, 4), blurRadius: 12),
        ];

  /// The theme's tokens, or [light] when a test pumps a widget without the KINAN theme.
  static KinanColors of(BuildContext context) => Theme.of(context).extension<KinanColors>() ?? light;

  /// An app sets its brand colours and its own grounds, lines and text here; the status colours and gold stay shared.
  @override
  KinanColors copyWith({
    Color? paper,
    Color? surface,
    Color? ink,
    Color? ink2,
    Color? muted,
    Color? line,
    Color? jade,
    Color? jadeInk,
    Color? jadeSoft,
    Color? chip,
    Color? soft,
    Color? jadeText,
    Color? lineControl,
    Set<String>? ownObjects,
  }) => KinanColors(
    paper: paper ?? this.paper,
    surface: surface ?? this.surface,
    ink: ink ?? this.ink,
    ink2: ink2 ?? this.ink2,
    muted: muted ?? this.muted,
    line: line ?? this.line,
    jade: jade ?? this.jade,
    jadeInk: jadeInk ?? this.jadeInk,
    jadeSoft: jadeSoft ?? this.jadeSoft,
    marigold: marigold,
    marigoldInk: marigoldInk,
    ok: ok,
    warn: warn,
    bad: bad,
    chip: chip ?? this.chip,
    soft: soft ?? this.soft,
    jadeText: jadeText ?? this.jadeText,
    marigoldSoft: marigoldSoft,
    marigoldText: marigoldText,
    dangerFill: dangerFill,
    lineControl: lineControl ?? this.lineControl,
    overlay: overlay,
    info: info,
    dark: dark,
    ownObjects: ownObjects ?? this.ownObjects,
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
      jadeText: l(jadeText, other.jadeText),
      marigoldSoft: l(marigoldSoft, other.marigoldSoft),
      marigoldText: l(marigoldText, other.marigoldText),
      dangerFill: l(dangerFill, other.dangerFill),
      lineControl: l(lineControl, other.lineControl),
      overlay: l(overlay, other.overlay),
      info: l(info, other.info),
      dark: t < 0.5 ? dark : other.dark,
      ownObjects: other.ownObjects,
    );
  }
}

extension KinanColorsContext on BuildContext {
  /// Shorthand: `context.k.jade`.
  KinanColors get k => KinanColors.of(this);
}
