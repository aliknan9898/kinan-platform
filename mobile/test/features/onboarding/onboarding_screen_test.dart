// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:material_ui/material_ui.dart' show Key;

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  Future<TestApp> open(WidgetTester tester, {required bool onboarded}) async {
    final app = TestApp((o, _) => json(200, <Object>[]), onboarded: onboarded);
    addTearDown(app.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    return app;
  }

  testWidgets('fresh install: three slides, Next walks through, "Start shopping" finishes and is remembered', (tester) async {
    final app = await open(tester, onboarded: false);
    expect(find.byKey(const Key('onboarding')), findsOneWidget);
    expect(find.byKey(const Key('onboarding.dot.0.current')), findsOneWidget);
    expect(find.byKey(const Key('onboarding.dot.3')), findsNothing, reason: 'at most three slides');
    expect(find.text('Duties included, where marked'), findsOneWidget);
    expect(find.byKey(const Key('ddp.badge')), findsOneWidget);

    await tester.tap(find.byKey(const Key('onboarding.next')));
    await tester.pumpAndSettle();
    expect(find.text('One cart, many shops'), findsOneWidget);
    await tester.tap(find.byKey(const Key('onboarding.next')));
    await tester.pumpAndSettle();
    expect(find.text('Follow every step'), findsOneWidget);
    expect(find.byKey(const Key('onboarding.skip')), findsNothing, reason: 'the last slide has only "Start shopping"');
    // The shop behind it has a key with the same words.
    expect(find.descendant(of: find.byKey(const Key('onboarding.next')), matching: find.text('Start shopping')), findsOneWidget);

    await tester.tap(find.byKey(const Key('onboarding.next')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('onboarding')), findsNothing);
    expect(app.preferences.values['kinan_onboarded'], '1');
  });

  testWidgets('Skip closes it at once', (tester) async {
    final app = await open(tester, onboarded: false);
    await tester.tap(find.byKey(const Key('onboarding.skip')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('onboarding')), findsNothing);
    expect(app.container.read(onboardingDoneProvider), isTrue);
  });

  testWidgets('a customer who already saw it never sees it again', (tester) async {
    await open(tester, onboarded: true);
    expect(find.byKey(const Key('onboarding')), findsNothing);
  });

  test('a fresh phone reads "not onboarded"; any saved choice means an existing customer', () async {
    expect((await SavedPreferences.load(MemoryPreferencesStore())).onboarded, isFalse);
    expect((await SavedPreferences.load(MemoryPreferencesStore({'kinan_lang': 'ar'}))).onboarded, isTrue);
    expect((await SavedPreferences.load(MemoryPreferencesStore({'kinan_onboarded': '1'}))).onboarded, isTrue);
  });
}
