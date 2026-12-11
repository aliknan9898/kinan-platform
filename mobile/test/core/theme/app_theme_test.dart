// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:kinan_shop/core/theme/app_colors.dart';
import 'package:kinan_shop/core/theme/app_theme.dart';

double contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

void main() {
  group('colour tokens meet WCAG AA (4.5:1) for text', () {
    final pairs = <String, (Color, Color)>{
      'primary text on background': (AppColors.textPrimary, AppColors.background),
      'secondary text on card': (AppColors.textSecondary, AppColors.surface),
      'muted text on background': (AppColors.textMuted, AppColors.background),
      'button label on emerald700': (AppColors.surface, AppColors.emerald700),
      'DDP badge text': (AppColors.emerald800, AppColors.emerald50),
      'error text on card': (AppColors.error, AppColors.surface),
    };
    for (final MapEntry(key: name, value: (fg, bg)) in pairs.entries) {
      test(name, () => expect(contrast(fg, bg), greaterThanOrEqualTo(4.5)));
    }

    test('brand emerald is too light for text, which is why text uses emerald700', () {
      expect(contrast(AppColors.surface, AppColors.emerald), lessThan(4.5));
    });
  });

  test('the theme carries the KINAN tokens', () {
    final theme = AppTheme.light();
    expect(theme.colorScheme.primary, AppColors.navy);
    expect(theme.scaffoldBackgroundColor, AppColors.background);
    expect(theme.extension<KinanColors>(), KinanColors.light);
    final filled = theme.filledButtonTheme.style!.backgroundColor!.resolve(<WidgetState>{});
    expect(filled, AppColors.emerald700);
  });

  testWidgets('KinanColors.of falls back to the light tokens without the KINAN theme', (tester) async {
    KinanColors? themed;
    KinanColors? plain;
    await tester.pumpWidget(MaterialApp(theme: AppTheme.light(), home: _Probe((c) => themed = c)));
    await tester.pumpWidget(MaterialApp(home: _Probe((c) => plain = c)));
    expect(themed!.ddpIcon, AppColors.emerald);
    expect(plain!.ddpBackground, AppColors.emerald50);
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
