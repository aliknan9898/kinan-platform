// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Visual QA (opt-in, not part of `flutter test`): renders the real seller app against a LOCAL backend seeded with demo
// data (tool/qa/seed_seller_backend.js, throwaway JSON database) and saves PNG screenshots to compare with
// public/seller.html (tool/qa/web_shots.js).
//
//   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/seller-shots flutter test tool/qa/native_shots_test.dart
//
// Only http://127.0.0.1 / localhost is accepted: this never talks to production.

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_seller/app.dart';
import 'package:kinan_seller/routing/seller_tab.dart';
import 'package:material_ui/material_ui.dart';

class _RealHttp extends HttpOverrides {}

final _backend = Platform.environment['KINAN_QA_BACKEND'];
final _out = Platform.environment['KINAN_QA_OUT'] ?? '/tmp/kinan-seller-shots';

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

/// Signs the demo seller in over real HTTP (local backend only) and returns the bearer token.
Future<String> _signIn(String backend) async {
  final client = HttpClient();
  try {
    final req = await client.postUrl(Uri.parse('$backend/api/auth/login'));
    req.headers.contentType = ContentType.json;
    req.write(jsonEncode({'email': 'seller@kinan.test', 'password': 'demo-seller-1', 'app': 'seller'}));
    final res = await req.close();
    final body = jsonDecode(await res.transform(utf8.decoder).join()) as Map<String, dynamic>;
    return body['token']! as String;
  } finally {
    client.close();
  }
}

void main() {
  final backend = _backend;
  final skip = backend == null || !RegExp(r'^http://(127\.0\.0\.1|localhost):\d+$').hasMatch(backend);

  Future<void> shoot(
    WidgetTester tester,
    String name, {
    String lang = 'en',
    String theme = 'light',
    double height = 844,
    SellerTab tab = SellerTab.dashboard,
    Future<void> Function(WidgetTester t)? then,
  }) async {
    HttpOverrides.global = _RealHttp();
    tester.view
      ..physicalSize = Size(390, height)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final token = await tester.runAsync(() => _signIn(backend!));
    final container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'dev', apiBaseUrl: backend!)),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: lang, theme: theme)),
        preferencesStoreProvider.overrideWithValue(MemoryPreferencesStore()),
        tokenStoreProvider.overrideWithValue(InMemoryTokenStore(AuthTokens(accessToken: token!))),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        openSitePageProvider.overrideWithValue((_) async {}),
      ],
    );
    addTearDown(container.dispose);
    final key = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: key,
        child: UncontrolledProviderScope(container: container, child: const SellerApp()),
      ),
    );
    Future<void> settleNetwork() async {
      for (var i = 0; i < 8; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    await settleNetwork();
    container.read(sellerTabProvider.notifier).show(tab);
    await settleNetwork();
    if (then != null) {
      await then(tester);
      await settleNetwork();
    }
    await tester.pump(const Duration(seconds: 1));
    final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final bytes = await tester.runAsync(() async {
      final image = await boundary.toImage();
      return (await image.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List();
    });
    Directory(_out).createSync(recursive: true);
    File('$_out/$name.png').writeAsBytesSync(bytes!);
    // Unmount, then let toasts and in-flight requests finish so no timer is left behind.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 1)));
    await tester.pump(const Duration(seconds: 16));
  }

  Future<void> wait(WidgetTester t) async {
    for (var i = 0; i < 6; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
      await t.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> tap(WidgetTester t, String key) async {
    await t.ensureVisible(find.byKey(Key(key)));
    await t.pump();
    await t.tap(find.byKey(Key(key)));
    await t.pump();
  }

  setUpAll(_loadFonts);

  testWidgets('dashboard', (t) => shoot(t, 'app_dashboard', height: 1800), skip: skip);
  testWidgets('dashboard (Arabic)', (t) => shoot(t, 'app_dashboard_ar', lang: 'ar', height: 1800), skip: skip);
  testWidgets('dashboard (dark)', (t) => shoot(t, 'app_dashboard_dark', theme: 'dark', height: 1800), skip: skip);
  testWidgets('products', (t) => shoot(t, 'app_products', tab: SellerTab.products, height: 1400), skip: skip);
  testWidgets(
    'products (Arabic)',
    (t) => shoot(t, 'app_products_ar', lang: 'ar', tab: SellerTab.products, height: 1400),
    skip: skip,
  );
  testWidgets(
    'orders (one open with its messages)',
    (t) => shoot(
      t,
      'app_orders',
      tab: SellerTab.orders,
      height: 1400,
      then: (t) async {
        await tap(t, 'order.ord_qa000002bb');
        await t.pump(const Duration(milliseconds: 400));
        await tap(t, 'order.ord_qa000002bb.messages');
      },
    ),
    skip: skip,
  );
  testWidgets('earnings', (t) => shoot(t, 'app_earnings', tab: SellerTab.earnings, height: 1600), skip: skip);
  testWidgets(
    'Kinan catalogue',
    (t) => shoot(t, 'app_catalog', tab: SellerTab.products, height: 1400, then: (t) => tap(t, 'products.catalog')),
    skip: skip,
  );
  testWidgets(
    'shop settings',
    (t) => shoot(t, 'app_settings', tab: SellerTab.account, height: 1600, then: (t) => tap(t, 'account.settings')),
    skip: skip,
  );
  testWidgets(
    'edit a manual product',
    (t) => shoot(
      t,
      'app_edit',
      tab: SellerTab.products,
      height: 2200,
      then: (t) async {
        await tap(t, 'product.lst_s1.edit');
        await wait(t);
        await tap(t, 'prices.web');
      },
    ),
    skip: skip,
  );
}
