// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/catalog/presentation/catalog_screens.dart';
import 'package:kinan_shop/features/catalog/presentation/home_3d.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

const _departments = [
  'home-kitchen', 'home-decor', 'garden-outdoor', 'pets', 'beauty', 'sports', 'electronics', //
  'fashion', 'baby-kids', 'toys', 'not-drawn-yet',
];

/// The 3D home page on every window Google Play's adaptive quality (Tier 3) and iPad ask for. Fake HTTP only.
void main() {
  Future<TestApp> open(WidgetTester tester, Size size, {String lang = 'en', double text = 1}) async {
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = text;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearAllTestValues);
    final app = TestApp((o, _) {
      if (o.uri.path == '/api/config/public') {
        return json(200, {
          'collections': [
            for (final id in _departments) {'id': id, 'kind': 'department', 'name': 'Dept $id', 'name_ar': 'قسم $id', 'count': 3},
          ],
        });
      }
      if (o.uri.path == '/api/catalog' && o.uri.queryParameters['collection'] == null) {
        return json(200, {
          'total': 14,
          'items': [
            for (var i = 0; i < 14; i++) {'id': 'p$i', 'title': 'Product $i', 'currency': 'USD', 'min_price': 20, 'images': <Object>[]},
          ],
        });
      }
      return json(200, {'items': <Object>[], 'total': 0});
    });
    addTearDown(app.dispose);
    app.container.read(appLanguageProvider.notifier).set(lang);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    return app;
  }

  final page = find.descendant(of: find.byType(CatalogFeedView), matching: find.byType(Scrollable)).first;

  test('every department picture is in the app, small, and none is unused', () {
    final files = {for (final f in Directory('assets/home').listSync()) f.uri.pathSegments.last: File(f.path).lengthSync()};
    final source = File('lib/features/catalog/presentation/home_3d.dart').readAsStringSync();
    for (final MapEntry(:key, :value) in files.entries) {
      expect(source, contains("'${key.replaceAll('.webp', '')}'"), reason: '$key is shipped but never shown');
      expect(value, lessThanOrEqualTo(key == 'hero.webp' ? 60 * 1024 : 20 * 1024), reason: key);
    }
    for (final id in _departments) {
      expect(files, contains('${departmentArt(id)}.webp'));
    }
  });

  for (final (name, size, lang, text) in [
    ('phone', const Size(390, 844), 'ar', 1.0),
    ('small phone, large text', const Size(320, 640), 'de', 2.0),
    ('phone on its side', const Size(844, 390), 'fr', 1.0),
    ('unfolded phone', const Size(673, 841), 'ar', 1.0),
    ('square foldable', const Size(700, 700), 'en', 1.0),
    ('tablet', const Size(1280, 800), 'it', 1.0),
  ]) {
    testWidgets('home on a $name: hero, eight tiles, the rest as chips, promises between the products', (tester) async {
      await open(tester, size, lang: lang, text: text);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const Key('home.hero')), findsOneWidget);
      // The header fills the window: its last button is at the edge of the page, not in the middle.
      final cart = tester.getRect(find.byKey(const Key('topbar.cart')));
      expect(lang == 'ar' ? cart.left : size.width - cart.right, lessThan(32));
      expect(tester.getSize(find.byKey(const Key('home.start'))).height, greaterThanOrEqualTo(44));
      await tester.scrollUntilVisible(find.byKey(const Key('home.promises')), 400, scrollable: page);
      expect(tester.takeException(), isNull);
      // Between the products: some before, some after.
      await tester.scrollUntilVisible(find.byKey(const Key('product.p13')), 400, scrollable: page);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('departments: studio pictures first, all of them reachable, a tile opens its page', (tester) async {
    await open(tester, const Size(390, 2600));
    for (final id in _departments) {
      expect(find.byKey(Key('dept.$id')), findsOneWidget, reason: id);
    }
    expect(find.descendant(of: find.byType(DepartmentTiles), matching: find.byType(HomeArt)), findsNWidgets(8));
    await tester.tap(find.byKey(const Key('dept.home-decor')));
    await tester.pumpAndSettle();
    expect(find.byType(CollectionScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('turning, unfolding and resizing keep the tab, the scroll position and typed text', (tester) async {
    final app = await open(tester, const Size(390, 844));
    double at() => tester.state<ScrollableState>(page).position.pixels;
    await tester.drag(page, const Offset(0, -500));
    await tester.pumpAndSettle();
    final before = at();
    expect(before, greaterThan(300));
    for (final size in const [Size(844, 390), Size(673, 841), Size(400, 400), Size(390, 844)]) {
      tester.view.physicalSize = size;
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: '$size');
    }
    expect(at(), closeTo(before, 1));

    app.container.read(shellTabProvider.notifier).show(ShellTab.account);
    await tester.pumpAndSettle();
    final email = find.byKey(const Key('signin.email'));
    await tester.ensureVisible(email);
    await tester.enterText(email, 'half@typed');
    for (final size in const [Size(844, 390), Size(673, 841), Size(390, 844)]) {
      tester.view.physicalSize = size;
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: '$size');
    }
    expect(app.container.read(shellTabProvider), ShellTab.account);
    expect(tester.widget<TextFormField>(email).controller!.text, 'half@typed');
  });
}
