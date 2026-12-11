// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// 4-point spacing scale and fixed sizes.
abstract final class AppSpacing {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const xl = 24.0;
  static const xxl = 32.0;
  static const tapTarget = 48.0;
  static const buttonHeight = 52.0;
}

abstract final class AppRadius {
  static const card = BorderRadius.all(Radius.circular(12));
  static const control = BorderRadius.all(Radius.circular(10));
}

/// The KINAN light theme. One theme for both languages: the platform font covers Latin and Arabic, so no font is
/// downloaded at runtime.
abstract final class AppTheme {
  static ThemeData light() {
    const scheme = ColorScheme(
      brightness: Brightness.light,
      primary: AppColors.navy,
      onPrimary: AppColors.surface,
      secondary: AppColors.emerald700,
      onSecondary: AppColors.surface,
      secondaryContainer: AppColors.emerald50,
      onSecondaryContainer: AppColors.emerald800,
      error: AppColors.error,
      onError: AppColors.surface,
      errorContainer: AppColors.errorBackground,
      onErrorContainer: AppColors.error,
      surface: AppColors.surface,
      onSurface: AppColors.textPrimary,
      onSurfaceVariant: AppColors.textSecondary,
      outline: AppColors.border,
      outlineVariant: AppColors.border,
    );
    const side = BorderSide(color: AppColors.border);
    const buttonShape = RoundedRectangleBorder(borderRadius: AppRadius.control);
    const buttonSize = Size(double.infinity, AppSpacing.buttonHeight);
    const tapSize = Size(AppSpacing.tapTarget, AppSpacing.tapTarget);
    const focusSide = BorderSide(color: AppColors.emerald, width: 2);

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: AppColors.background,
      extensions: const [KinanColors.light],
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.navy,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        shape: Border(bottom: side),
      ),
      cardTheme: const CardThemeData(
        color: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: AppRadius.card, side: side),
      ),
      dividerTheme: const DividerThemeData(color: AppColors.border, thickness: 1, space: 1),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.emerald700,
          foregroundColor: AppColors.surface,
          disabledBackgroundColor: AppColors.border,
          disabledForegroundColor: AppColors.disabled,
          minimumSize: buttonSize,
          shape: buttonShape,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(foregroundColor: AppColors.navy, side: side, minimumSize: buttonSize, shape: buttonShape),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: AppColors.emerald700, minimumSize: tapSize),
      ),
      inputDecorationTheme: const InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surface,
        border: OutlineInputBorder(borderRadius: AppRadius.control, borderSide: side),
        enabledBorder: OutlineInputBorder(borderRadius: AppRadius.control, borderSide: side),
        focusedBorder: OutlineInputBorder(borderRadius: AppRadius.control, borderSide: focusSide),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: AppColors.emerald50,
        elevation: 0,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.emerald),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating, backgroundColor: AppColors.navy),
    );
  }
}
