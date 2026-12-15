// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Opt-in screenshots with synthetic data only. Run from seller/ with
// KINAN_QA_OUT=/tmp/seller-qa flutter test tool/qa/fake_shots_test.dart
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_seller/app.dart';
import 'package:material_ui/material_ui.dart';

import '../../test/support/backend.dart';
import '../../test/support/seller_test_app.dart';

Future<void> _loadFonts() async {
  final manifest = jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<Object?>;
  for (final f in manifest.cast<Map<String, Object?>>()) {
    final loader = FontLoader(f['family']! as String);
    for (final a in (f['fonts']! as List).cast<Map<String, Object?>>()) {
      loader.addFont(rootBundle.load(a['asset']! as String));
    }
    await loader.load();
  }
}

void main() {
  final out = Platform.environment['KINAN_QA_OUT'];
  for (final lang in ['en', 'ar']) {
    for (final theme in ['light', 'dark']) {
      testWidgets('seller tabs $lang $theme', (tester) async {
        await tester.runAsync(_loadFonts);
        tester.view
          ..physicalSize = const Size(390, 844)
          ..devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final app = SellerTestApp(
          backend(),
          session: const AuthTokens(accessToken: 'fixture'),
          language: lang,
          theme: theme,
        );
        addTearDown(app.dispose);
        final key = GlobalKey();
        await tester.pumpWidget(
          RepaintBoundary(
            key: key,
            child: UncontrolledProviderScope(container: app.container, child: const SellerApp()),
          ),
        );
        await tester.pumpAndSettle();
        await tester.runAsync(
          () => precacheImage(const AssetImage('assets/images/icon-seller.png'), tester.element(find.byType(Scaffold).first)),
        );
        await tester.pumpAndSettle();
        for (final tab in ['dashboard', 'products', 'orders', 'earnings', 'account']) {
          await tester.tap(find.byKey(Key('tab.$tab')));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          await tester.runAsync(() async {
            final image = await boundary.toImage();
            try {
              final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
              final file = File('$out/${tab}_${lang}_$theme.png');
              await file.parent.create(recursive: true);
              await file.writeAsBytes(bytes!.buffer.asUint8List());
            } finally {
              image.dispose();
            }
          });
        }
        expect(app.adapter.calls.every((call) => call.method == 'GET'), isTrue);
      }, skip: out == null || out.isEmpty);
    }
  }
}
