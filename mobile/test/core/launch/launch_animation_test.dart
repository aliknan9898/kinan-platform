// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/launch/launch_motion.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

class _BrokenStore implements PreferencesStore {
  @override
  Future<Map<String, String>> readAll(Set<String> keys) async => throw StateError('storage (test)');
  @override
  Future<void> write(String key, String? value) async => throw StateError('storage (test)');
}

void main() {
  final launch = find.byKey(const Key('launch'));

  Future<TestApp> open(WidgetTester tester, LaunchMotion motion, {Future<void>? ready, bool onboarded = true}) async {
    final app = TestApp((o, _) => json(200, <Object>[]), onboarded: onboarded);
    addTearDown(app.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: app.container,
        child: ProviderScope(
          overrides: [
            launchMotionProvider.overrideWithValue(motion),
            launchReadyProvider.overrideWithValue(ready ?? Future<void>.value()),
          ],
          child: const KinanApp(),
        ),
      ),
    );
    return app;
  }

  /// Runs the clock in 20 ms frames.
  Future<void> run(WidgetTester tester, double seconds) async {
    for (var i = 0; i < seconds * 50; i++) {
      await tester.pump(const Duration(milliseconds: 20));
    }
  }

  test('the full animation plays once a day; a broken store never blocks the start', () async {
    final store = MemoryPreferencesStore();
    expect(await LaunchMotion.next(store, DateTime(2026, 1, 5, 9)), LaunchMotion.full);
    expect(store.values[LaunchMotion.dayKey], '2026-01-05');
    expect(await LaunchMotion.next(store, DateTime(2026, 1, 5, 23)), LaunchMotion.brief);
    expect(await LaunchMotion.next(store, DateTime(2026, 1, 6)), LaunchMotion.full);
    expect(await LaunchMotion.next(_BrokenStore(), DateTime(2026)), LaunchMotion.brief);
  });

  test('the saved day does not count as a returning customer: the onboarding still shows', () async {
    final store = MemoryPreferencesStore();
    await LaunchMotion.next(store, DateTime(2026));
    expect((await SavedPreferences.load(store)).onboarded, isFalse);
  });

  testWidgets('first start of the day: covers the shop, greets, then leaves it usable in under three seconds', (tester) async {
    await open(tester, LaunchMotion.full);
    expect(launch, findsOneWidget);
    expect(find.byType(KBrand), findsOneWidget, reason: 'the shop is already mounted below');
    await run(tester, 2);
    expect(launch, findsOneWidget);
    expect(find.textContaining('Good '), findsOneWidget);
    await run(tester, .95);
    expect(launch, findsNothing);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('tab.categories')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  testWidgets('later starts take about a second and a half', (tester) async {
    await open(tester, LaunchMotion.brief);
    await run(tester, .8);
    expect(launch, findsOneWidget);
    await run(tester, .85);
    expect(launch, findsNothing);
  });

  testWidgets('one tap opens the shop at once', (tester) async {
    await open(tester, LaunchMotion.full);
    await run(tester, .4);
    await tester.tap(launch);
    await run(tester, .3);
    expect(launch, findsNothing);
  });

  testWidgets('slow data: it waits with a message, but never longer than the limit', (tester) async {
    await open(tester, LaunchMotion.brief, ready: Completer<void>().future);
    await run(tester, 2.4);
    expect(find.text('One moment, the shop is getting ready'), findsOneWidget);
    await run(tester, 1.7);
    expect(launch, findsNothing);
  });

  testWidgets('data that fails to load does not hold it', (tester) async {
    final failed = Completer<void>();
    await open(tester, LaunchMotion.brief, ready: failed.future);
    failed.completeError(StateError('offline (test)'));
    await run(tester, 1.65);
    expect(launch, findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a fresh install lands on the onboarding', (tester) async {
    await open(tester, LaunchMotion.full, onboarded: false);
    await run(tester, 2.95);
    expect(launch, findsNothing);
    expect(find.byKey(const Key('onboarding')), findsOneWidget);
  });

  testWidgets('"reduce motion" shows no animation', (tester) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await open(tester, LaunchMotion.full);
    await tester.pump();
    expect(launch, findsNothing);
    await tester.pumpAndSettle();
  });

  testWidgets('no animation unless main() asks for it', (tester) async {
    await open(tester, LaunchMotion.none);
    expect(launch, findsNothing);
    await tester.pumpAndSettle();
  });
}
