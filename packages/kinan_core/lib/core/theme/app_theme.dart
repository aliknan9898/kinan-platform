// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../ui/kinan_3d.dart' show KSunkenBorder;
import 'app_colors.dart';
import 'kinan_tokens.g.dart';

/// Spacing used by the website's layout (`.wrap` 16, `.stack` 12, `.stack-lg` 20, `.panel` 18).
abstract final class AppSpacing {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const panel = 18.0;
  static const xl = 20.0;
  static const xxl = 32.0;
  static const tapTarget = 48.0;

  /// Design system v2: buttons are 48 high (touch target); compact web visuals are 36 inside a 48 hit box.
  static const buttonHeight = KinanTouch.min;
  static const buttonHeightSmall = KinanTouch.compactWebVisual;

  /// `.wrap` side padding.
  static const page = 16.0;
}

/// Radii from the design tokens: sm 8 · md 12 · lg 16 · xl 24 · pill.
abstract final class AppRadius {
  static const sm = BorderRadius.all(Radius.circular(KinanRadius.sm));
  static const md = BorderRadius.all(Radius.circular(KinanRadius.md));
  static const lg = BorderRadius.all(Radius.circular(KinanRadius.lg));
  static const xl = BorderRadius.all(Radius.circular(KinanRadius.xl));
  static const pill = BorderRadius.all(Radius.circular(KinanRadius.pill));
  static const card = lg;
  static const control = md;
}

/// The website's three typefaces (`public/assets/fonts.css`), bundled under `assets/fonts/`.
abstract final class KinanFonts {
  /// The website's `@font-face` ranges pick a file by weight: Bricolage 400–600 → regular file, 650–800 → bold
  /// file. Flutter matches the file's own weight instead, so a 600 would get the bold file; map it like CSS does.
  static FontWeight displayFile(FontWeight w) => w.value <= 600 ? FontWeight.w400 : FontWeight.w700;

  static const display = 'Bricolage Grotesque';
  static const body = 'Instrument Sans';
  static const arabic = 'IBM Plex Sans Arabic';

  /// `--font-body` (LTR) with Arabic glyphs from Plex (`:lang(ar)` on the website).
  static const bodyFallback = [arabic];

  /// RTL: `"IBM Plex Sans Arabic", "Instrument Sans"` — Plex is subset to Arabic, so Latin falls through to Instrument.
  static const rtlFallback = [body];
}

/// Text styles of `kinan.css`, resolved for the reading direction.
///  * body `15px/1.55 var(--font-body)` (RTL: Plex Arabic, line-height 1.65)
///  * h1 26–40 / 700, h2 20 / 650, h3 16 / 600, Bricolage, line-height 1.15, letter-spacing −.01em
///    (RTL: Plex Arabic 700, line-height 1.35, no letter-spacing)
class KinanType {
  const KinanType._(this.rtl, this.color);
  factory KinanType.of(BuildContext context) =>
      KinanType._(Directionality.maybeOf(context) == TextDirection.rtl, KinanColors.of(context).ink);

  final bool rtl;
  final Color color;

  TextStyle body({double size = 15, FontWeight weight = FontWeight.w400, Color? color, double? height}) => TextStyle(
    fontFamily: rtl ? KinanFonts.arabic : KinanFonts.body,
    fontFamilyFallback: rtl ? KinanFonts.rtlFallback : KinanFonts.bodyFallback,
    fontSize: size,
    fontWeight: weight,
    height: height ?? (rtl ? 1.65 : 1.55),
    color: color ?? this.color,
  );

  TextStyle display({double size = 20, FontWeight weight = FontWeight.w700, Color? color, double? letterSpacingEm}) => TextStyle(
    fontFamily: rtl ? KinanFonts.arabic : KinanFonts.display,
    fontFamilyFallback: rtl ? KinanFonts.rtlFallback : KinanFonts.bodyFallback,
    fontSize: size,
    fontWeight: rtl ? FontWeight.w700 : KinanFonts.displayFile(weight),
    height: rtl ? 1.35 : 1.15,
    letterSpacing: rtl ? 0 : size * (letterSpacingEm ?? -0.01),
    color: color ?? this.color,
  );

  TextStyle get h1 => display(size: 26, weight: FontWeight.w700);

  /// h2 is weight 650 on the website, which its @font-face maps to the bold file.
  TextStyle get h2 => display(size: 20, weight: FontWeight.w700);

  /// h3 is weight 600, which the website's @font-face maps to the regular file (400–600).
  TextStyle get h3 => display(size: 16, weight: FontWeight.w600);
}

/// Light (the website's default) and dark (`data-theme="dark"`) themes, for LTR and RTL.
abstract final class AppTheme {
  static ThemeData light({bool rtl = false}) => build(KinanColors.light, rtl: rtl);
  static ThemeData dark({bool rtl = false}) => build(KinanColors.darkPalette, rtl: rtl);

  static ThemeData build(KinanColors k, {bool rtl = false}) {
    final t = KinanType._(rtl, k.ink);
    final scheme = ColorScheme(
      brightness: k.dark ? Brightness.dark : Brightness.light,
      primary: k.jade,
      onPrimary: k.jadeInk,
      secondary: k.jade,
      onSecondary: k.jadeInk,
      secondaryContainer: k.jadeSoft,
      onSecondaryContainer: k.jadeText,
      tertiary: k.marigold,
      onTertiary: k.marigoldInk,
      error: k.dangerFill,
      onError: Colors.white,
      errorContainer: k.bad.withValues(alpha: .11),
      onErrorContainer: k.bad,
      surface: k.surface,
      onSurface: k.ink,
      onSurfaceVariant: k.ink2,
      surfaceContainerHighest: k.chip,
      outline: k.line,
      outlineVariant: k.line,
      inverseSurface: k.ink,
      onInverseSurface: k.paper,
    );
    final side = BorderSide(color: k.line);
    // Essential control borders (inputs, checkboxes) need >=3:1 against the surface (WCAG 1.4.11).
    final controlSide = BorderSide(color: k.lineControl);
    const buttonShape = RoundedRectangleBorder(borderRadius: AppRadius.md);
    const buttonPadding = EdgeInsetsDirectional.symmetric(horizontal: 16, vertical: 10);
    // The shade inside the top of a text field.
    final sunken = k.dark ? const Color(0x59000000) : const Color(0x1F172923);
    const minButton = Size(0, AppSpacing.buttonHeight);
    final label = t.body(size: 14, weight: FontWeight.w600, height: 1.2);
    final body = t.body();

    final textTheme = TextTheme(
      displaySmall: t.display(size: 30, weight: FontWeight.w700, letterSpacingEm: -0.035),
      headlineLarge: t.h1,
      headlineMedium: t.h1,
      headlineSmall: t.h2,
      titleLarge: t.h2,
      titleMedium: t.h3,
      titleSmall: t.body(size: 15, weight: FontWeight.w600),
      bodyLarge: body,
      bodyMedium: body,
      bodySmall: t.body(size: 13, color: k.muted),
      labelLarge: label,
      labelMedium: t.body(size: 13, weight: FontWeight.w600),
      labelSmall: t.body(size: 11, weight: FontWeight.w600, height: 1.2),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: scheme.brightness,
      colorScheme: scheme,
      fontFamily: rtl ? KinanFonts.arabic : KinanFonts.body,
      fontFamilyFallback: rtl ? KinanFonts.rtlFallback : KinanFonts.bodyFallback,
      textTheme: textTheme,
      primaryTextTheme: textTheme,
      scaffoldBackgroundColor: k.paper,
      canvasColor: k.paper,
      dividerColor: k.line,
      splashFactory: InkSparkle.splashFactory,
      extensions: [k],
      appBarTheme: AppBarTheme(
        backgroundColor: k.surface,
        foregroundColor: k.ink,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: t.h2,
        shape: Border(bottom: side),
        systemOverlayStyle: k.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      ),
      cardTheme: CardThemeData(
        color: k.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: AppRadius.lg, side: side),
      ),
      dividerTheme: DividerThemeData(color: k.line, thickness: 1, space: 1),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: k.jade,
          foregroundColor: k.jadeInk,
          disabledBackgroundColor: k.jade.withValues(alpha: .5),
          disabledForegroundColor: k.jadeInk,
          minimumSize: minButton,
          padding: buttonPadding,
          shape: buttonShape,
          textStyle: label,
          elevation: 0,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: k.ink,
          side: side,
          minimumSize: minButton,
          padding: buttonPadding,
          shape: buttonShape,
          textStyle: label,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: k.jadeText,
          minimumSize: const Size(AppSpacing.tapTarget, AppSpacing.tapTarget),
          textStyle: label,
        ),
      ),
      iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(foregroundColor: k.ink)),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: k.surface,
        isDense: true,
        contentPadding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 11),
        hintStyle: t.body(color: k.muted),
        labelStyle: t.body(size: 13, weight: FontWeight.w600, color: k.ink2),
        floatingLabelBehavior: FloatingLabelBehavior.never,
        border: KSunkenBorder(shade: sunken, borderRadius: AppRadius.md, borderSide: controlSide),
        enabledBorder: KSunkenBorder(shade: sunken, borderRadius: AppRadius.md, borderSide: controlSide),
        focusedBorder: KSunkenBorder(
          shade: sunken,
          borderRadius: AppRadius.md,
          borderSide: BorderSide(color: k.jadeText, width: 2),
        ),
        errorBorder: KSunkenBorder(
          shade: sunken,
          borderRadius: AppRadius.md,
          borderSide: BorderSide(color: k.bad),
        ),
        focusedErrorBorder: KSunkenBorder(
          shade: sunken,
          borderRadius: AppRadius.md,
          borderSide: BorderSide(color: k.bad),
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? k.jade : Colors.transparent),
        checkColor: WidgetStatePropertyAll(k.jadeInk),
      ),
      radioTheme: RadioThemeData(
        fillColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? k.jadeText : k.muted),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? k.jadeInk : k.surface),
        trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? k.jade : k.line),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(color: k.jadeText, linearTrackColor: k.line),
      dialogTheme: DialogThemeData(
        backgroundColor: k.surface,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.lg),
        barrierColor: k.overlay,
        titleTextStyle: t.h2,
        contentTextStyle: body,
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: k.surface,
        surfaceTintColor: Colors.transparent,
        modalBarrierColor: k.overlay,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
        showDragHandle: true,
        dragHandleColor: k.line,
      ),
      snackBarTheme: SnackBarThemeData(
        // `.toast`: ink background, paper text, radius 10, 14px.
        behavior: SnackBarBehavior.floating,
        backgroundColor: k.ink,
        contentTextStyle: t.body(size: 14, color: k.paper),
        actionTextColor: k.marigold,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.md),
        elevation: 0,
      ),
      popupMenuTheme: PopupMenuThemeData(color: k.surface, surfaceTintColor: Colors.transparent),
      listTileTheme: ListTileThemeData(iconColor: k.ink2, textColor: k.ink),
      // Default builders: iOS Cupertino (edge swipe-back), Android predictive back (manifest
      // android:enableOnBackInvokedCallback="true").
      // On Android the arriving page also turns in slightly, in 3D.
      pageTransitionsTheme: PageTransitionsTheme(
        builders: {...const PageTransitionsTheme().builders, TargetPlatform.android: const DepthPageTransitionsBuilder()},
      ),
    );
  }
}

/// Android's own page change (predictive back included), with the arriving page turning in slightly around its edge.
/// Flat as soon as it has arrived, and never tilted when the phone asks for less motion.
class DepthPageTransitionsBuilder extends PageTransitionsBuilder {
  const DepthPageTransitionsBuilder();

  static const _platform = PredictiveBackPageTransitionsBuilder();

  @override
  Duration get transitionDuration => _platform.transitionDuration;

  @override
  Duration get reverseTransitionDuration => _platform.reverseTransitionDuration;

  @override
  DelegatedTransitionBuilder? get delegatedTransition => _platform.delegatedTransition;

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final side = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;
    final page = AnimatedBuilder(
      animation: animation,
      child: child,
      builder: (context, page) {
        final left = still ? 0.0 : 1 - Curves.easeOutCubic.transform(animation.value);
        return Transform(
          alignment: side > 0 ? Alignment.centerRight : Alignment.centerLeft,
          transform: Matrix4.identity()
            ..setEntry(3, 2, .0008)
            ..rotateY(left * -.22 * side),
          child: page,
        );
      },
    );
    return _platform.buildTransitions(route, context, animation, secondaryAnimation, page);
  }
}
