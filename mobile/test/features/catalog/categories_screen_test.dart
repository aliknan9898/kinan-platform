// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:material_ui/material_ui.dart' show Key;

import '../../support/fake_http.dart';
import '../../support/test_app.dart';

void main() {
  Future<void> openTab(WidgetTester tester, Object categories) async {
    final app = TestApp((o, _) => o.uri.path == '/api/categories' ? json(200, categories) : json(200, <Object>[]));
    addTearDown(app.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: app.container, child: const KinanApp()));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Categories').last);
    await tester.pumpAndSettle();
  }

  testWidgets('the Categories tab lists every category with its name', (tester) async {
    await openTab(tester, [
      {'id': 'home', 'en': 'Home & Kitchen', 'ar': 'المنزل والمطبخ', 'count': 12},
      {'id': 'toys', 'en': 'Toys', 'count': 3},
    ]);
    expect(find.byKey(const Key('categories.list')), findsOneWidget);
    expect(find.byKey(const Key('categories.home')), findsOneWidget);
    expect(find.text('Home & Kitchen'), findsOneWidget);
    expect(find.text('Toys'), findsOneWidget);
  });

  testWidgets('no categories: the empty state, not a blank page', (tester) async {
    await openTab(tester, <Object>[]);
    expect(find.byKey(const Key('categories.empty')), findsOneWidget);
  });
}
