// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_seller/app.dart';
import 'package:kinan_seller/features/auth/data/google_sign_in_links.dart';
import 'package:kinan_seller/features/auth/seller_auth_module.dart';
import 'package:kinan_seller/core/csv_files.dart';
import 'package:kinan_seller/core/pdf_share.dart';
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

/// kinanseller:// links pushed by the test.
class FakeSignInLinks implements SignInLinks {
  final _c = StreamController<Uri>.broadcast();
  void push(String link) => _c.add(Uri.parse(link));
  @override
  Stream<Uri> get links => _c.stream;
}

/// The real seller providers over a [FakeAdapter]: no network, no device storage.
class SellerTestApp {
  SellerTestApp(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    AuthTokens? session,
    this.language = 'en',
    String theme = 'light',
  }) : adapter = FakeAdapter(handler),
       tokens = InMemoryTokenStore(session) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: theme)),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(profile),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
        signInLinksProvider.overrideWithValue(links),
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        csvPickerProvider.overrideWithValue(() async => csvFile),
        csvSharerProvider.overrideWithValue((text, name, _) async => shared.add((name, text.length))),
        pdfSharerProvider.overrideWithValue((bytes, name, _) async {
          if (String.fromCharCodes(bytes.take(5)) != '%PDF-') throw const NotAPdf();
          shared.add((name, bytes.length));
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
  final profile = InMemoryProfileCache();
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  final String language;
  late final ProviderContainer container;

  final links = FakeSignInLinks();

  /// The file the phone's picker returns; null: closed without a choice.
  ({String name, List<int> bytes})? csvFile;

  /// Pages opened outside the app (Google's sign-in).
  final external = <Uri>[];

  /// Site pages the app asked the browser to open.
  final opened = <String>[];

  /// PDFs handed to the share sheet: (file name, size).
  final shared = <(String, int)>[];

  Future<void> pump(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const SellerApp()));
    await tester.pumpAndSettle();
  }

  void dispose() => container.dispose();
}
