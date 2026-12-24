// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/launch_intro.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  Widget app({VoidCallback? onTap}) => LaunchIntro(
    brand: LaunchBrand.shop,
    child: MaterialApp(
      home: Scaffold(
        body: Center(
          child: TextButton(onPressed: onTap ?? () {}, child: const Text('home')),
        ),
      ),
    ),
  );

  testWidgets('shows the app name over the app, then leaves by itself', (tester) async {
    var taps = 0;
    await tester.pumpWidget(app(onTap: () => taps++));
    expect(find.text('home'), findsOneWidget, reason: 'the app is built under the launch screen from the first frame');
    await tester.pump(const Duration(milliseconds: 2200));
    expect(find.text('Kinan Shop'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('Kinan Shop'), findsNothing);
    await tester.tap(find.text('home'));
    expect(taps, 1);
  });

  testWidgets('a tap skips it without reaching the app underneath', (tester) async {
    var taps = 0;
    await tester.pumpWidget(app(onTap: () => taps++));
    await tester.pump(const Duration(milliseconds: 200));
    await tester.tapAt(tester.getCenter(find.byType(MaterialApp)));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump();
    expect(find.text('Kinan Shop'), findsNothing);
    expect(taps, 0);
  });

  testWidgets('reduce motion: a short still picture', (tester) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await tester.pumpWidget(app());
    await tester.pump(const Duration(milliseconds: 50));
    expect(tester.widget<Opacity>(find.ancestor(of: find.text('Kinan Shop'), matching: find.byType(Opacity)).first).opacity, 1);
    await tester.pump(LaunchIntro.stillDuration);
    await tester.pump();
    expect(find.text('Kinan Shop'), findsNothing);
  });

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

  testWidgets('every app has its own colour and full name', (tester) async {
    expect(LaunchBrand.values.map((b) => b.color).toSet(), hasLength(6));
    expect('${LaunchBrand.shop.first} ${LaunchBrand.shop.second}', 'Kinan Shop');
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
