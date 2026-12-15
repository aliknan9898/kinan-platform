// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_icons.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  // The tab bar places the cart badge in a full-width slot (start: 0, end: 0) and centres it there.
  testWidgets('the badge keeps the website size (18 high, hugging its count) in a wide slot', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: const Scaffold(
          body: SizedBox(
            width: 300,
            height: 60,
            child: Stack(
              children: [PositionedDirectional(top: 0, start: 0, end: 0, child: Center(child: KBadge(1)))],
            ),
          ),
        ),
      ),
    );
    final size = tester.getSize(find.byType(KBadge));
    expect(size.height, 18);
    expect(size.width, lessThanOrEqualTo(24), reason: 'one digit: min width 18');
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: const Center(child: KBadge(120)),
      ),
    );
    expect(find.text('99+'), findsOneWidget);
    expect(tester.getSize(find.byType(KBadge)).width, lessThan(60));
  });

  testWidgets('an icon button badge is not clipped by the round button and a tap on it presses the button', (tester) async {
    var taps = 0;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: Center(
            child: KIconButton(icon: KinanIcon.cart, tooltip: 'Cart', badge: 1, onPressed: () => taps++),
          ),
        ),
      ),
    );
    final clipped = find.ancestor(
      of: find.byType(KBadge),
      matching: find.byWidgetPredicate((w) => w is Material && w.clipBehavior != Clip.none),
    );
    expect(clipped, findsNothing);
    await tester.tap(find.byType(KBadge));
    expect(taps, 1);
  });
}
