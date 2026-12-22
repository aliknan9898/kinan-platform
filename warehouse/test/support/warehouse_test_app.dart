// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_warehouse/app.dart';
import 'package:kinan_warehouse/composition.dart';
import 'package:kinan_warehouse/core/warehouse_links.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import 'fake_http.dart';

/// The real Warehouse providers over a [FakeAdapter]: no network, no device storage.
class WarehouseTestApp {
  WarehouseTestApp(FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {AuthTokens? session, String language = 'en'})
    : adapter = FakeAdapter(handler),
      tokens = InMemoryTokenStore(session) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        ...whOverrides,
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: 'light')),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        dioProvider.overrideWith((ref) {
          final dio = createDio(
            config: ref.watch(appConfigProvider),
            tokens: ref.watch(tokenStoreProvider),
            onSessionExpired: ref.watch(sessionEventsProvider).notifyExpired,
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
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  late final ProviderContainer container;
  final opened = <String>[];
  final external = <Uri>[];

  Future<void> pump(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const WarehouseApp()));
    await tester.pumpAndSettle();
  }

  void dispose() => container.dispose();
}
