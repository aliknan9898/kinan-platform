// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Visual QA (opt-in, not part of `flutter test`): renders the real app against a LOCAL backend seeded with demo data
// (tool/qa/seed_local_backend.js, throwaway JSON database) and saves PNG screenshots to compare with the PWA.
//
//   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/shots flutter test tool/qa/native_shots_test.dart
//
// Only http://127.0.0.1 / localhost is accepted: this never talks to production.

import 'dart:async';

import 'package:kinan_shop/core/session/auth_state.dart';
import 'package:kinan_shop/features/cart_checkout/presentation/checkout_screen.dart';

import '../../test/support/fake_http.dart';

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/app.dart';
import 'package:kinan_shop/composition.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/deep_link/deep_link_providers.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/push/push_providers.dart';
import 'package:kinan_shop/core/session/profile_cache.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/cart_checkout/data/local_cart_store.dart';
import 'package:kinan_shop/features/cart_checkout/domain/cart_line.dart';
import 'package:kinan_shop/core/ui/shell_tab.dart';
import 'package:kinan_shop/features/catalog/catalog_module.dart';
import 'package:material_ui/material_ui.dart';

import '../../test/support/test_app.dart' show FakeApple, FakeGoogle, FakeLinks, TestApp;

class _RealHttp extends HttpOverrides {}

final _backend = Platform.environment['KINAN_QA_BACKEND'];
final _out = Platform.environment['KINAN_QA_OUT'] ?? '/tmp/kinan-native-shots';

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
  final backend = _backend;
  final skip = backend == null || !RegExp(r'^http://(127\.0\.0\.1|localhost):\d+$').hasMatch(backend);

  Future<void> shoot(
    WidgetTester tester,
    String name, {
    String lang = 'en',
    String? country = 'GB',
    String theme = 'light',
    double height = 844,
    Future<void> Function(WidgetTester t, ProviderContainer c)? then,
  }) async {
    HttpOverrides.global = _RealHttp();
    tester.view
      ..physicalSize = Size(390, height)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'dev', apiBaseUrl: _backend!)),
        pushMessagingProvider.overrideWithValue(null),
        devicePlatformProvider.overrideWithValue('ios'),
        appLinkSourceProvider.overrideWithValue(FakeLinks()),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: lang, country: country, theme: theme)),
        preferencesStoreProvider.overrideWithValue(MemoryPreferencesStore()),
        tokenStoreProvider.overrideWithValue(InMemoryTokenStore()),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        localCartStoreProvider.overrideWithValue(InMemoryLocalCartStore()),
        googleSignInServiceProvider.overrideWithValue(FakeGoogle()),
        appleSignInServiceProvider.overrideWithValue(FakeApple(available: false)),
        ...compositionOverrides(),
      ],
    );
    addTearDown(container.dispose);
    final key = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: key,
        child: UncontrolledProviderScope(container: container, child: const KinanApp()),
      ),
    );
    Future<void> settleNetwork() async {
      for (var i = 0; i < 8; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 400)));
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    await settleNetwork();
    if (then != null) {
      await then(tester, container);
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
    // Unmount so live widgets (countdowns, carousels) leave no pending timers behind.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 16));
  }

  setUpAll(_loadFonts);

  testWidgets('home (GB)', (t) => shoot(t, 'native_home_gb'), skip: skip);
  testWidgets('home (no country)', (t) => shoot(t, 'native_home_nocountry', country: null), skip: skip);
  testWidgets('home (Arabic)', (t) => shoot(t, 'native_home_ar', lang: 'ar'), skip: skip);
  testWidgets('home (dark)', (t) => shoot(t, 'native_home_dark', theme: 'dark'), skip: skip);
  testWidgets(
    'shop page',
    (t) => shoot(
      t,
      'native_shop',
      then: (t, c) async => unawaited(c.read(navigatorKeyProvider).currentState!.push(CatalogRoutes.shop('sel_casanova'))),
    ),
    skip: skip,
  );
  testWidgets(
    'department',
    (t) => shoot(
      t,
      'native_dept',
      then: (t, c) async => unawaited(c.read(navigatorKeyProvider).currentState!.push(CatalogRoutes.collection('home-decor'))),
    ),
    skip: skip,
  );
  testWidgets(
    'search',
    (t) => shoot(
      t,
      'native_search',
      then: (t, c) async => unawaited(c.read(navigatorKeyProvider).currentState!.push(CatalogRoutes.search('lamp'))),
    ),
    skip: skip,
  );
  for (final (name, lang, theme) in [
    ('native_product', 'en', 'light'),
    ('native_product_ar', 'ar', 'light'),
    ('native_product_dark', 'en', 'dark'),
  ]) {
    testWidgets(
      name,
      (t) => shoot(
        t,
        name,
        lang: lang,
        theme: theme,
        height: 1900,
        then: (t, c) async => unawaited(c.read(navigatorKeyProvider).currentState!.push(CatalogRoutes.product('lst_qa1'))),
      ),
      skip: skip,
    );
  }
  for (final (name, lang) in [('native_cart', 'en'), ('native_cart_ar', 'ar')]) {
    testWidgets(
      name,
      (t) => shoot(
        t,
        name,
        lang: lang,
        height: 1200,
        then: (t, c) async {
          await c
              .read(cartControllerProvider.notifier)
              .add(const CartLine(listingId: 'lst_qa1', mpSkuId: 'v_R8dQ0lDPHp4FGLmT', qty: 2, title: 'Linen cushion cover'));
          c.read(shellTabProvider.notifier).show(ShellTab.cart);
        },
      ),
      skip: skip,
    );
  }
  for (final (name, tab) in [('native_account_guest', ShellTab.account), ('native_orders_guest', ShellTab.orders)]) {
    testWidgets(name, (t) => shoot(t, name, height: 1200, then: (t, c) async => c.read(shellTabProvider.notifier).show(tab)), skip: skip);
  }

  for (final page in ['checkout', 'request', 'track']) {
    testWidgets('fixture $page', (tester) async {
      tester.view
        ..physicalSize = const Size(390, 844)
        ..devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final app = TestApp((o, _) => o.uri.path == '/api/buyer/requests' ? json(200, []) : json(200, {'items': [], 'addresses': []}));
      addTearDown(app.dispose);
      await app.container
          .read(sessionProvider.notifier)
          .signedIn(const SessionUser(id: 'demo', email: 'ada@example.test', name: 'Ada', role: 'buyer'));
      final key = GlobalKey();
      await tester.pumpWidget(
        RepaintBoundary(
          key: key,
          child: UncontrolledProviderScope(container: app.container, child: const KinanApp()),
        ),
      );
      await tester.pumpAndSettle();
      final nav = app.container.read(navigatorKeyProvider).currentState!;
      if (page == 'checkout') {
        nav.push(CheckoutScreen.route()).ignore();
      } else {
        nav.pushNamed('/$page').ignore();
      }
      await tester.pumpAndSettle();
      final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      await tester.runAsync(() async {
        final image = await boundary.toImage();
        File('$_out/native_$page.png').writeAsBytesSync((await image.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List());
        image.dispose();
      });
    }, skip: skip);
  }
}
