// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/theme/app_theme.dart';
import 'package:kinan_shop/core/ui/widgets.dart';
import 'package:kinan_shop/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

Widget _host(double width, ValueChanged<int> onChanged) => MaterialApp(
  theme: AppTheme.light(),
  localizationsDelegates: AppLocalizations.localizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  home: Scaffold(
    body: Align(
      alignment: AlignmentDirectional.topStart,
      child: SizedBox(
        width: width,
        child: Wrap(children: [QuantityStepper(value: 2, onChanged: onChanged)]),
      ),
    ),
  ),
);

void main() {
  testWidgets('keeps the website size (132×40) when it fits', (tester) async {
    await tester.pumpWidget(_host(300, (_) {}));
    expect(tester.getSize(find.byType(QuantityStepper)), const Size(132, 40));
  });

  // Regression: on an Android emulator the cart line left the stepper ~100 px and it overflowed.
  testWidgets('scales down on a narrow cart line instead of overflowing, and still works', (tester) async {
    var qty = 2;
    await tester.pumpWidget(_host(100, (q) => qty = q));
    expect(tester.takeException(), isNull);
    expect(tester.getSize(find.byType(QuantityStepper)).width, lessThanOrEqualTo(100));
    await tester.tap(find.text('+'));
    expect(qty, 3);
  });
}
