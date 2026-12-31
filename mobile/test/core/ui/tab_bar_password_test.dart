// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/ui/password_field.dart';
import 'package:kinan_core/core/ui/tab_bar_3d.dart';
import 'package:kinan_shop/core/theme/app_theme.dart';
import 'package:kinan_shop/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

Future<void> _pump(WidgetTester tester, Widget child, {String lang = 'en', double text = 1, Size size = const Size(360, 720)}) async {
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(),
      locale: Locale(lang),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      builder: (context, page) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(text)),
        child: page!,
      ),
      home: child,
    ),
  );
}

Widget _bar(ValueChanged<int> onSelect, {int selected = 0}) => Scaffold(
  bottomNavigationBar: KFloatingTabBar(
    selected: selected,
    onSelect: onSelect,
    tabs: [
      for (final (i, l) in ['Home', 'Catégories', 'Warenkorb', 'Bestellungen', 'Account'].indexed)
        KTab(
          id: '$i',
          label: l,
          badge: i == 2 ? 3 : 0,
          icon: (c) => Icon(Icons.home, size: 22, color: c),
        ),
    ],
  ),
);

void main() {
  for (final (lang, text, size) in [
    ('en', 1.0, const Size(360, 720)),
    ('ar', 1.0, const Size(320, 640)),
    ('de', 2.0, const Size(320, 640)),
    ('ar', 1.0, const Size(1280, 800)),
  ]) {
    testWidgets('tab bar at ${size.width.toInt()} px, $lang, text ×$text: large targets, spoken state', (tester) async {
      final semantics = tester.ensureSemantics();
      var tapped = -1;
      await _pump(tester, _bar((i) => tapped = i), lang: lang, text: text, size: size);
      expect(tester.takeException(), isNull);
      for (var i = 0; i < 5; i++) {
        final box = tester.getSize(find.byKey(Key('tab.$i')));
        expect(box.height, greaterThanOrEqualTo(48));
        expect(box.width, greaterThanOrEqualTo(48));
      }
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      await expectLater(tester, meetsGuideline(textContrastGuideline));
      expect(tester.getSemantics(find.bySemanticsLabel('Home')), isSemantics(isSelected: true, isButton: true, hasTapAction: true));
      expect(find.bySemanticsLabel('Warenkorb (3)'), findsOneWidget);
      await tester.tap(find.byKey(const Key('tab.3')));
      expect(tapped, 3);
      semantics.dispose();
    });
  }

  testWidgets('password: hidden at first, shown on demand, hidden again on send and when the app is left', (tester) async {
    final c = TextEditingController(text: 'secret');
    addTearDown(c.dispose);
    var sent = 0;
    await _pump(
      tester,
      Scaffold(
        body: KPasswordField(controller: c, autofillHints: const [AutofillHints.password], onSubmitted: (_) => sent++),
      ),
      lang: 'ar',
    );
    bool hidden() => tester.widget<TextField>(find.byType(TextField)).obscureText;
    final eye = find.byKey(const Key('password.show'));
    expect(hidden(), isTrue);
    expect(tester.getSize(eye).shortestSide, greaterThanOrEqualTo(48));
    expect(find.byTooltip('إظهار كلمة المرور'), findsOneWidget);

    await tester.tap(eye);
    await tester.pump();
    expect(hidden(), isFalse);
    expect(c.text, 'secret');
    expect(find.byTooltip('إخفاء كلمة المرور'), findsOneWidget);
    await tester.showKeyboard(find.byType(TextField));
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pump();
    expect((hidden(), sent), (true, 1));

    await tester.tap(eye);
    await tester.pump();
    expect(hidden(), isFalse);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    await tester.pump();
    expect(hidden(), isTrue, reason: 'never readable in the app switcher');
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
  });
}
