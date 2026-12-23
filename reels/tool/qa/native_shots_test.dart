// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

// Opt-in, not part of `flutter test`: the real Reels app against scripts/qa-apps-server.js (LOCAL, synthetic data).
// Saves app_reels_<screen>_<language>.png next to the website's pictures (scripts/qa-apps-web-shots.js), and works
// through the app's main task over real HTTP.
//
//   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/kinan-shots flutter test tool/qa/native_shots_test.dart

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_reels/app.dart';
import 'package:kinan_reels/composition.dart';
import 'package:material_ui/material_ui.dart';

class _RealHttp extends HttpOverrides {
  // No kept-alive connections: their timers would outlive the test.
  @override
  HttpClient createHttpClient(SecurityContext? context) => super.createHttpClient(context)..idleTimeout = Duration.zero;
}

final _backend = Platform.environment['KINAN_QA_BACKEND'] ?? '';
final _out = Platform.environment['KINAN_QA_OUT'] ?? '/tmp/kinan-shots';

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

/// The app on a phone screen, talking to the local server.
class Phone {
  Phone(this.t, this.lang);
  final WidgetTester t;
  final String lang;
  final opened = <String>[];
  final _key = GlobalKey();

  Future<void> start({double height = 844, Map<String, String> saved = const {}}) async {
    HttpOverrides.global = _RealHttp();
    // ignore: invalid_use_of_visible_for_testing_member, this is a test outside test/
    FlutterSecureStorage.setMockInitialValues({});
    await t.runAsync(_loadFonts);
    t.view
      ..physicalSize = Size(390, height)
      ..devicePixelRatio = 1;
    addTearDown(t.view.reset);
    final links = StreamController<Uri>.broadcast();
    addTearDown(links.close);
    final container = ProviderContainer(
      overrides: [
        ...reelsOverrides,
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'dev', apiBaseUrl: _backend)),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: lang, theme: 'light')),
        preferencesStoreProvider.overrideWithValue(MemoryPreferencesStore(saved)),
        tokenStoreProvider.overrideWithValue(InMemoryTokenStore()),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        signInLinksProvider.overrideWithValue(links.stream),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
      ],
    );
    addTearDown(container.dispose);
    await t.pumpWidget(
      RepaintBoundary(
        key: _key,
        child: UncontrolledProviderScope(container: container, child: const ReelsApp()),
      ),
    );
    await wait(8);
  }

  Future<void> wait([int n = 5]) async {
    for (var i = 0; i < n; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 120)));
      await t.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> tap(String key) async {
    // A reel fills the screen; scrolling to its button would leave the page.
    if (!key.startsWith('reel.')) await t.ensureVisible(find.byKey(Key(key)));
    await wait(2);
    await t.tap(find.byKey(Key(key)));
    await wait();
  }

  /// Swipes to the product with colours.
  Future<void> showLeash() async {
    for (var i = 0; i < 20 && find.byKey(const Key('reel.stage.lst_qa0')).evaluate().isEmpty; i++) {
      if (find.byKey(const Key('feed')).evaluate().isNotEmpty) await t.fling(find.byKey(const Key('feed')), const Offset(0, -500), 1500);
      await wait(14);
    }
  }

  Future<void> type(String key, String text) => t.enterText(find.byKey(Key(key)), text);

  Future<void> shot(String name) async {
    await wait(4);
    await t.runAsync(() async {
      final image = await (_key.currentContext!.findRenderObject()! as RenderRepaintBoundary).toImage();
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      await Directory(_out).create(recursive: true);
      await File('$_out/app_reels_${name}_$lang.png').writeAsBytes(png!.buffer.asUint8List());
    });
  }

  /// What another app sees on the server.
  Future<Object?> elsewhere(String email, String path) async => t.runAsync(() async {
    final http = HttpClient();
    Future<Object?> ask(String method, String p, {Object? body, String? token}) async {
      final r = await http.openUrl(method, Uri.parse('$_backend$p'));
      r.headers.contentType = ContentType.json;
      if (token != null) r.headers.set('Authorization', 'Bearer $token');
      if (body != null) r.write(jsonEncode(body));
      return jsonDecode(await utf8.decodeStream(await r.close()));
    }

    final session = await ask('POST', '/api/auth/login', body: {'email': email, 'password': 'local-test-1'}) as Map;
    return ask('GET', path, token: session['token'] as String);
  });
}

void main() {
  final skip = !RegExp(r'^http://127\.0\.0\.1:\d+$').hasMatch(_backend);

  for (final lang in ['en', 'ar']) {
    testWidgets('interests ($lang)', skip: skip, (t) async {
      final phone = Phone(t, lang);
      await phone.start();
      await phone.shot('interests');
    });
    testWidgets('feed, quick buy, and the cart on the account ($lang)', skip: skip, (t) async {
      t.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(t.platformDispatcher.clearAccessibilityFeaturesTestValue);
      final phone = Phone(t, lang);
      await phone.start(saved: {'kinan_reels_onboarded': 'true'});
      await phone.showLeash();
      await phone.shot('feed');
      await phone.tap('top.settings');
      await phone.tap('settings.signin');
      await phone.shot('signin');
      await phone.type('signin.email', 'buyer@example.test');
      await phone.type('signin.password', 'local-test-1');
      await phone.tap('signin.submit');
      await phone.wait(10);
      await phone.showLeash();
      await phone.tap('reel.buy.lst_qa0');
      await phone.shot('buy');
      await phone.tap('buy.add');
      final cart = (await phone.elsewhere('buyer@example.test', '/api/buyer/cart'))! as Map;
      expect((cart['items'] as List).map((l) => (l as Map)['listing_id']), contains('lst_qa0'));
    });
  }
}
