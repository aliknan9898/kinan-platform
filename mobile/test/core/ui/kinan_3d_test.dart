// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:io';

import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

/// The shared 3D components (`packages/kinan_core/lib/core/ui/kinan_3d.dart`), used by the six apps.
Future<void> _pump(
  WidgetTester tester,
  Widget child, {
  bool dark = false,
  bool rtl = false,
  bool still = false,
  double text = 1,
  double width = 400,
}) async {
  await tester.binding.setSurfaceSize(Size(width, 900));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    MaterialApp(
      theme: dark ? AppTheme.dark(rtl: rtl) : AppTheme.light(rtl: rtl),
      locale: Locale(rtl ? 'ar' : 'en'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      home: Builder(
        builder: (context) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(text), disableAnimations: still),
          child: Scaffold(
            body: SingleChildScrollView(padding: const EdgeInsets.all(16), child: child),
          ),
        ),
      ),
    ),
  );
}

double _contrast(Color a, Color b) {
  final x = a.computeLuminance(), y = b.computeLuminance();
  return ((x > y ? x : y) + .05) / ((x > y ? y : x) + .05);
}

void main() {
  test('every object is in the package and at most 15 KB', () {
    final shared = KArt.values.where((a) => a.shared);
    for (final a in shared) {
      final f = File('../packages/kinan_core/${a.asset}');
      expect(f.existsSync(), isTrue, reason: a.asset);
      expect(f.lengthSync(), lessThanOrEqualTo(15 * 1024), reason: a.asset);
    }
    final files = Directory('../packages/kinan_core/assets/objects').listSync().length;
    expect(files, shared.length, reason: 'no unused picture may be shipped to phones');
  });

  test('white text is readable on every brand band', () {
    // Shop, seller, ship, warehouse, admin: light mode, then the dark mode fill.
    for (final c in const [
      Color(0xFF016744),
      Color(0xFF0B7D57),
      Color(0xFF48278C),
      Color(0xFF5E38AB),
      Color(0xFF10264D),
      Color(0xFF1C3F7A),
      Color(0xFF1D4ED8),
      Color(0xFF172923),
      Color(0xFF2B453C),
    ]) {
      expect(_contrast(KBand.onBand, c), greaterThanOrEqualTo(4.5), reason: '$c');
      expect(_contrast(Color.alphaBlend(KBand.onBandSoft, c), c), greaterThanOrEqualTo(4.5), reason: 'soft on $c');
    }
  });

  testWidgets('a key goes down while it is pressed and comes back', (tester) async {
    var taps = 0;
    await _pump(tester, KButton(label: 'Add', onPressed: () => taps++));
    final rest = tester.getTopLeft(find.text('Add')).dy;
    final finger = await tester.startGesture(tester.getCenter(find.text('Add')));
    await tester.pump();
    expect(tester.getTopLeft(find.text('Add')).dy, rest + 3);
    await finger.up();
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.text('Add')).dy, rest);
    expect(taps, 1);
  });

  testWidgets('with reduced motion a key stays still and still works', (tester) async {
    var taps = 0;
    await _pump(tester, KButton(label: 'Add', onPressed: () => taps++), still: true);
    final rest = tester.getTopLeft(find.text('Add')).dy;
    final finger = await tester.startGesture(tester.getCenter(find.text('Add')));
    await tester.pump();
    expect(tester.getTopLeft(find.text('Add')).dy, rest);
    await finger.up();
    await tester.pumpAndSettle();
    expect(taps, 1);
  });

  testWidgets('small buttons, chips and segments take a 48 px high tap, once per tap', (tester) async {
    var small = 0, chip = 0;
    await _pump(
      tester,
      Column(
        children: [
          KButton(key: const Key('b'), label: 'Edit', small: true, onPressed: () => small++),
          KChip(key: const Key('c'), label: 'All', selected: true, onTap: () => chip++),
          KSegmented<int>(key: const Key('s'), values: const [0, 1], labels: const ['A', 'B'], selected: 0, onChanged: (_) {}),
        ],
      ),
    );
    for (final k in ['b', 'c', 's']) {
      expect(tester.getSize(find.byKey(Key(k))).height, greaterThanOrEqualTo(48), reason: k);
    }
    await tester.tapAt(tester.getTopLeft(find.byKey(const Key('b'))) + const Offset(20, 2)); // above the visible button
    await tester.tap(find.text('Edit'));
    await tester.tapAt(tester.getTopLeft(find.byKey(const Key('c'))) + const Offset(20, 2));
    await tester.tap(find.text('All'));
    expect((small, chip), (2, 2));
  });

  testWidgets('a disabled small button does nothing', (tester) async {
    await _pump(tester, const KButton(label: 'Edit', small: true, onPressed: null));
    await tester.tap(find.text('Edit'));
    expect(tester.takeException(), isNull);
  });

  testWidgets('errors show the offline cloud without a connection and support otherwise', (tester) async {
    KArt art() => tester.widget<KObject>(find.byType(KObject)).art;
    await _pump(tester, ErrorView(error: const ApiException(ApiErrorKind.network), onRetry: () {}));
    expect(art(), KArt.offline);
    await _pump(
      tester,
      ErrorView(
        error: PlatformException(code: 'x'),
        onRetry: () {},
      ),
    );
    expect(art(), KArt.support);
  });

  testWidgets('objects are decoration: screen readers get only the words', (tester) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, const KEmptyState(title: 'Nothing here', art: KArt.parcel));
    expect(find.byType(KObject), findsOneWidget);
    expect(tester.getSemantics(find.text('Nothing here')).label, 'Nothing here');
    expect(
      find.descendant(of: find.byType(KObject), matching: find.byWidgetPredicate((w) => w is Semantics && w.properties.image == true)),
      findsNothing,
    );
    handle.dispose();
  });

  for (final rtl in [false, true]) {
    for (final dark in [false, true]) {
      for (final (width, text) in const [(400.0, 1.0), (320.0, 2.0)]) {
        testWidgets('no overflow: 3D parts ${rtl ? 'ar' : 'en'} ${dark ? 'dark' : 'light'} ${width.toInt()} text $text', (tester) async {
          await _pump(
            tester,
            Column(
              spacing: 16,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                KBand(
                  title: rtl ? 'أرسل طردًا إلى أي مكان' : 'Send a parcel anywhere',
                  subtitle: rtl ? 'خالص الرسوم من الباب إلى الباب' : 'Door to door, duties paid',
                  art: KArt.van,
                  children: [
                    const SizedBox(height: 12),
                    KButton(label: rtl ? 'ابدأ الآن' : 'Start now', variant: KButtonVariant.gold, onPressed: () {}),
                  ],
                ),
                KPanel(
                  child: Column(
                    spacing: 12,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const TextField(decoration: InputDecoration(hintText: 'KN-1024')),
                      KButton(label: rtl ? 'متابعة' : 'Continue', onPressed: () {}),
                      KButton(label: rtl ? 'رجوع' : 'Back', variant: KButtonVariant.ghost, onPressed: () {}),
                      KButton(label: rtl ? 'حذف' : 'Delete', variant: KButtonVariant.danger, onPressed: () {}),
                      Wrap(
                        spacing: 8,
                        children: [
                          KChip(label: rtl ? 'الكل' : 'All', selected: true, onTap: () {}),
                          KChip(label: rtl ? 'معروض' : 'Live', selected: false, onTap: () {}),
                        ],
                      ),
                    ],
                  ),
                ),
                KEmptyState(title: rtl ? 'سلتك فارغة' : 'Your cart is empty', art: KArt.cart),
              ],
            ),
            dark: dark,
            rtl: rtl,
            text: text,
            width: width,
          );
          expect(tester.takeException(), isNull);
          // Large text takes the whole width of the band.
          expect(find.descendant(of: find.byType(KBand), matching: find.byType(KObject)), text > 1.5 ? findsNothing : findsOneWidget);
        });
      }
    }
  }
}
