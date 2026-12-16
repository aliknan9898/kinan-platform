// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_ship/core/ship_format.dart';
import 'package:kinan_ship/l10n/ship_localizations.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  test('delivery days read min–max, like ship.js days()', () async {
    final en = await ShipLocalizations.delegate.load(const Locale('en'));
    final ar = await ShipLocalizations.delegate.load(const Locale('ar'));
    expect(shipDays(en, 5, 8), '5–8 working days');
    expect(shipDays(en, 1, 1), '1 working day');
    expect(shipDays(en, 3, 3), '3 working days');
    expect(shipDays(ar, 5, 8), 'من 5 إلى 8 أيام عمل');
  });

  test('prices like Intl en-GB currency', () {
    expect(shipMoney(4130, 'EUR'), '€41.30');
    expect(shipMoney(123456, 'EUR'), '€1,234.56');
  });
}
