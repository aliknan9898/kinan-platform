// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/sign_in_card.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('sign-in: the scene shows when there is room and steps aside for the keyboard', (tester) async {
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    Finder scene() => find.byType(SolidLogo);
    for (final (size, keyboard, shown) in [
      (const Size(390, 844), 0.0, true),
      (const Size(390, 844), 320.0, false),
      (const Size(320, 568), 0.0, false),
    ]) {
      tester.view.physicalSize = size;
      tester.view.viewInsets = FakeViewPadding(bottom: keyboard);
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(child: SignInCard(child: Text('form'))),
          ),
        ),
      );
      await tester.pump();
      expect(find.text('form'), findsOneWidget);
      expect(scene(), shown ? findsOneWidget : findsNothing, reason: '$size keyboard $keyboard');
    }
  });

  testWidgets('Android pages turn in and end flat; no turn with reduce motion', (tester) async {
    for (final still in [false, true]) {
      final nav = GlobalKey<NavigatorState>();
      await tester.pumpWidget(
        MaterialApp(
          key: ValueKey(still),
          navigatorKey: nav,
          theme: ThemeData(platform: TargetPlatform.android, pageTransitionsTheme: AppTheme.light().pageTransitionsTheme),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: still),
            child: child!,
          ),
          home: const Scaffold(body: Text('one')),
        ),
      );
      nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => const Scaffold(body: Text('two'))));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 40));
      bool turned() => tester
          .widgetList<Transform>(find.ancestor(of: find.text('two', skipOffstage: false), matching: find.byType(Transform)))
          .any((t) => t.transform.entry(3, 0).abs() > 1e-6);
      expect(turned(), !still);
      await tester.pumpAndSettle();
      expect(turned(), isFalse);
      expect(find.text('two'), findsOneWidget);
    }
  });
}
