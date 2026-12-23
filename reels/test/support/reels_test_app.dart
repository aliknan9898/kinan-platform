// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_apple/apple_sign_in.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_reels/app.dart';
import 'package:kinan_reels/composition.dart';
import 'package:kinan_reels/features/feed/feed_module.dart';
import 'package:material_ui/material_ui.dart';

import 'fake_http.dart';

/// The system's Apple sheet, answered by the test.
class FakeAppleSignIn implements AppleSignIn {
  FakeAppleSignIn(this.answer);
  final Future<AppleCredential?> Function() answer;
  @override
  Future<bool> isAvailable() async => true; // the plugin says so on Android too
  @override
  Future<AppleCredential?> request() => answer();
}

/// The real Reels providers over a [FakeAdapter]: no network or device storage.
class ReelsTestApp {
  ReelsTestApp(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    bool signedIn = true,
    String language = 'en',
    String theme = 'light',
    String? country,
    bool onboarded = true,
    AppleSignIn? apple,
  }) : adapter = FakeAdapter(handler),
       tokens = InMemoryTokenStore(signedIn ? const AuthTokens(accessToken: 'tok') : null) {
    if (onboarded) preferences.values['kinan_reels_onboarded'] = 'true';
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        ...reelsOverrides,
        if (apple != null) appleSignInProvider.overrideWithValue(apple),
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: theme, country: country)),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        signInLinksProvider.overrideWithValue(links.stream),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        shareLinkProvider.overrideWithValue((url, title, _) async => shared.add(url)),
        dioProvider.overrideWith((ref) {
          final dio = createDio(
            config: ref.watch(appConfigProvider),
            tokens: ref.watch(tokenStoreProvider),
            onSessionExpired: ref.watch(sessionEventsProvider).notifyExpired,
            contextHeaders: () => {'X-Kinan-Country': ref.read(deliveryCountryProvider) ?? ''},
            adapter: adapter,
            sleep: (_) async {},
          );
          ref.onDispose(dio.close);
          return dio;
        }),
      ],
    );
  }

  final preferences = MemoryPreferencesStore();
  final links = StreamController<Uri>.broadcast();
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  late final ProviderContainer container;
  final opened = <String>[];
  final external = <Uri>[];
  final shared = <Uri>[];

  Future<void> pump(WidgetTester tester, {Size size = const Size(400, 860)}) async {
    // The view, not only the surface: the app reads its width from MediaQuery.
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    addTearDown(dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const ReelsApp()));
    await settle(tester);
  }

  void dispose() {
    container.dispose();
    links.close();
  }
}

/// A playing reel never settles: give sheets, pages and requests time instead.
Future<void> settle(WidgetTester tester, [int ms = 600]) async {
  for (var i = 0; i < ms ~/ 50; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

Future<void> tapKey(WidgetTester tester, String key) async {
  await tester.tap(find.byKey(Key(key)));
  await settle(tester);
}

/// Shows the next reel.
Future<void> swipeUp(WidgetTester tester) async {
  await tester.fling(find.byKey(const Key('feed')), const Offset(0, -500), 1500);
  await settle(tester, 1500); // taps are ignored until the page rests
}
