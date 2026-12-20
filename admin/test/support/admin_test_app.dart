// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_admin/app.dart';
import 'package:kinan_admin/composition.dart';
import 'package:kinan_admin/core/admin_links.dart';
import 'package:kinan_admin/features/access/access_module.dart';
import 'package:kinan_admin/features/access/data/google_sign_in_links.dart';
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

/// kinanadmin:// links pushed by the test.
class FakeSignInLinks implements SignInLinks {
  final _c = StreamController<Uri>.broadcast();
  @override
  Future<Uri?> initialLink() async => null;
  @override
  Stream<Uri> get links => _c.stream;
}

/// The real Admin providers over a [FakeAdapter]: no network, no device storage.
class AdminTestApp {
  AdminTestApp(FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {AuthTokens? session, String language = 'en'})
    : adapter = FakeAdapter(handler),
      tokens = InMemoryTokenStore(session) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        ...adminOverrides,
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: 'light')),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        signInLinksProvider.overrideWithValue(FakeSignInLinks()),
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
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const AdminApp()));
    await tester.pumpAndSettle();
  }

  void dispose() => container.dispose();
}
