// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_seller/core/seller_theme.dart';
import 'package:material_ui/material_ui.dart';

double _ratio(Color a, Color b) {
  final x = a.computeLuminance() + .05;
  final y = b.computeLuminance() + .05;
  return x > y ? x / y : y / x;
}

void main() {
  for (final (name, k) in [('light', SellerTheme.lightColors), ('dark', SellerTheme.darkColors)]) {
    test('$name: grounds, lines and text wear the purple of KINAN Seller, not the green of KINAN Shop', () {
      final own = {
        'paper': k.paper,
        'ink2': k.ink2,
        'muted': k.muted,
        'line': k.line,
        'lineControl': k.lineControl,
        'chip': k.chip,
        'soft': k.soft,
        'jade': k.jade,
        'jadeSoft': k.jadeSoft,
        'jadeText': k.jadeText,
        if (k.dark) 'surface': k.surface,
      };
      own.forEach((token, c) => expect(c.b > c.g && c.b > c.r, isTrue, reason: '$token $c'));
    });

    test('$name: text stays readable', () {
      for (final ground in [k.paper, k.surface, k.chip, k.soft]) {
        for (final text in [k.ink, k.ink2, k.muted, k.jadeText]) {
          expect(_ratio(text, ground), greaterThanOrEqualTo(4.5), reason: '$text on $ground');
        }
        expect(_ratio(k.lineControl, ground), greaterThanOrEqualTo(3), reason: 'control border on $ground');
      }
      expect(_ratio(k.jadeInk, k.jade), greaterThanOrEqualTo(4.5));
    });

    test('$name: status colours stay the shared ones', () {
      final shared = k.dark ? KinanColors.darkPalette : KinanColors.light;
      expect([k.ok, k.warn, k.bad, k.marigold], [shared.ok, shared.warn, shared.bad, shared.marigold]);
    });
  }
}
