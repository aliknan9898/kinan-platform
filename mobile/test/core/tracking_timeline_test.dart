// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('the steps stand in one row on a small phone, also with large text and in Arabic', (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 568);
    addTearDown(tester.view.reset);
    for (final (direction, scale) in [(TextDirection.ltr, 1.0), (TextDirection.rtl, 1.6)]) {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: MediaQuery(
            data: MediaQueryData(size: const Size(320, 568), textScaler: TextScaler.linear(scale)),
            child: Directionality(
              textDirection: direction,
              child: const Scaffold(
                body: KTrackingTimeline(
                  steps: [
                    (label: 'Booked & paid', reached: true, when: null),
                    (label: 'Handed to carrier', reached: true, when: '25/12'),
                    (label: 'In transit', reached: false, when: null),
                    (label: 'Delivered', reached: false, when: null),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      final at = [
        for (final k in ['0.done', '1.done.current', '2', '3']) tester.getCenter(find.byKey(Key('tracking.step.$k'))),
      ];
      expect(at.map((o) => o.dy).toSet(), hasLength(1));
      for (var i = 1; i < at.length; i++) {
        expect(at[i].dx > at[i - 1].dx, direction == TextDirection.ltr);
      }
      expect(tester.takeException(), isNull);
    }
  });
}
