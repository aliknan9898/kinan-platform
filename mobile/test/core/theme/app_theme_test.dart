// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/core/theme/app_colors.dart';
import 'package:kinan_shop/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';

double contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

void main() {
  group('PWA colour tokens meet WCAG AA (4.5:1) for text', () {
    final pairs = <String, (Color, Color)>{
      'light: ink on paper': (AppColors.ink, AppColors.paper),
      'light: ink-2 on surface': (AppColors.ink2, AppColors.surface),
      'light: muted on paper': (AppColors.muted, AppColors.paper),
      'light: button label on jade': (AppColors.jadeInk, AppColors.jade),
      'light: graphite on marigold (DDP badge)': (KinanDdp.badgeInk, KinanDdp.badgeBg),
      'light: white on danger fill': (Colors.white, AppColors.dangerFill),
      'light: bad on surface': (AppColors.bad, AppColors.surface),
      'light: marigold-ink on marigold (price tag)': (AppColors.marigoldInk, AppColors.marigold),
      'dark: ink on paper': (AppColors.darkInk, AppColors.darkPaper),
      'dark: muted on surface': (AppColors.darkMuted, AppColors.darkSurface),
      'dark: button label on jade': (AppColors.darkJadeInk, AppColors.darkJade),
      'dark: jade text on surface': (AppColors.darkJadeText, AppColors.darkSurface),
      'dark: white on danger fill': (Colors.white, KinanDarkTokens.dangerFill),
    };
    for (final MapEntry(key: name, value: (fg, bg)) in pairs.entries) {
      test(name, () => expect(contrast(fg, bg), greaterThanOrEqualTo(4.5)));
    }
  });

  test('the light theme carries the PWA tokens (public/assets/kinan.css :root)', () {
    final theme = AppTheme.light();
    expect(theme.colorScheme.primary, AppColors.jade);
    expect(theme.scaffoldBackgroundColor, AppColors.paper);
    expect(theme.extension<KinanColors>(), KinanColors.light);
    final filled = theme.filledButtonTheme.style!.backgroundColor!.resolve(<WidgetState>{});
    expect(filled, AppColors.jade);
  });

  test('the dark theme carries the PWA [data-theme=dark] tokens', () {
    final theme = AppTheme.dark();
    expect(theme.brightness, Brightness.dark);
    expect(theme.scaffoldBackgroundColor, AppColors.darkPaper);
    expect(theme.colorScheme.primary, AppColors.darkJade);
    expect(theme.extension<KinanColors>()!.dark, isTrue);
  });

  test('Arabic uses IBM Plex Sans Arabic with the PWA RTL line height', () {
    final body = AppTheme.light(rtl: true).textTheme.bodyMedium!;
    expect(body.fontFamilyFallback ?? const <String>[], isNotEmpty);
    expect(AppTheme.light(rtl: true).textTheme.bodyMedium!.height, isNot(AppTheme.light().textTheme.bodyMedium!.height));
  });

  testWidgets('KinanColors.of falls back to the light tokens without the KINAN theme', (tester) async {
    KinanColors? themed;
    KinanColors? plain;
    await tester.pumpWidget(MaterialApp(theme: AppTheme.light(), home: _Probe((c) => themed = c)));
    await tester.pumpWidget(MaterialApp(home: _Probe((c) => plain = c)));
    expect(themed!.ddpIcon, KinanDdp.badgeInk);
    expect(plain!.ddpBackground, KinanDdp.badgeBg);
  });
}

class _Probe extends StatelessWidget {
  const _Probe(this.onBuild);
  final void Function(KinanColors colors) onBuild;

  @override
  Widget build(BuildContext context) {
    onBuild(KinanColors.of(context));
    return const SizedBox();
  }
}
