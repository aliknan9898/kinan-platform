// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/launch/launch_motion.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_seller/app.dart';
import 'package:material_ui/material_ui.dart';

import '../support/backend.dart';
import '../support/seller_test_app.dart';

void main() {
  final launch = find.byKey(const Key('launch'));

  Future<void> open(WidgetTester tester, LaunchMotion motion) async {
    final app = SellerTestApp(backend(), session: const AuthTokens(accessToken: 'fixture'));
    addTearDown(app.container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: app.container,
        child: ProviderScope(overrides: [launchMotionProvider.overrideWithValue(motion)], child: const SellerApp()),
      ),
    );
  }

  /// Runs the clock in 20 ms frames.
  Future<void> run(WidgetTester tester, double seconds) async {
    for (var i = 0; i < seconds * 50; i++) {
      await tester.pump(const Duration(milliseconds: 20));
    }
  }

  testWidgets('the opening animation introduces the app, then leaves in under three seconds', (tester) async {
    await open(tester, LaunchMotion.full);
    await run(tester, 2);
    expect(launch, findsOneWidget);
    expect(find.descendant(of: launch, matching: find.text('KINAN Seller')), findsOneWidget);
    await run(tester, .95);
    expect(launch, findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('one tap skips it', (tester) async {
    await open(tester, LaunchMotion.full);
    await run(tester, .4);
    await tester.tap(launch);
    await run(tester, .3);
    expect(launch, findsNothing);
  });

  testWidgets('it never shows unless main() asks for it', (tester) async {
    await open(tester, LaunchMotion.none);
    await tester.pump();
    expect(launch, findsNothing);
    await run(tester, .7); // lets the first requests finish
    expect(launch, findsNothing);
  });
}
