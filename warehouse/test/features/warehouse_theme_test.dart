// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_warehouse/core/warehouse_theme.dart';

void main() {
  test('control borders are the blue of KINAN Warehouse and stand out from their grounds', () {
    for (final k in [WarehouseTheme.lightColors, WarehouseTheme.darkColors]) {
      final c = k.lineControl;
      expect(c.b > c.g && c.g > c.r, isTrue);
      for (final ground in [k.paper, k.surface]) {
        final x = c.computeLuminance() + .05;
        final y = ground.computeLuminance() + .05;
        expect(x > y ? x / y : y / x, greaterThanOrEqualTo(3));
      }
    }
  });
}
