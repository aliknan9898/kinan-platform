// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/profile_cache.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_warehouse/app.dart';
import 'package:kinan_warehouse/composition.dart';
import 'package:kinan_warehouse/core/pdf_share.dart';
import 'package:kinan_warehouse/features/operations/domain/photo_source.dart';
import 'package:kinan_warehouse/features/operations/operations_module.dart';
import 'package:material_ui/material_ui.dart';

import 'fake_http.dart';

/// 1×1 PNG.
final tinyPhoto = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

class FakePhotos implements PhotoSource {
  int gallery = 1;
  String? waitingFor;
  bool forgotten = false;
  @override
  Future<List<int>?> takePhoto(String orderId) async => tinyPhoto;
  @override
  Future<List<List<int>>> choosePhotos() async => List.filled(gallery, tinyPhoto);
  @override
  Future<List<List<int>>> recover(String orderId) async => waitingFor == orderId ? [tinyPhoto] : const [];
  @override
  Future<void> forget() async => forgotten = true;
}

/// The real Warehouse providers over a [FakeAdapter]: no network, camera or device storage.
class WarehouseTestApp {
  WarehouseTestApp(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    bool signedIn = true,
    String language = 'en',
    String theme = 'light',
  }) : adapter = FakeAdapter(handler),
       tokens = InMemoryTokenStore(signedIn ? const AuthTokens(accessToken: 'tok') : null) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        ...warehouseOverrides,
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: theme)),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        signInLinksProvider.overrideWithValue(links.stream),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        pdfSharerProvider.overrideWithValue((bytes, name, _) async {
          if (String.fromCharCodes(bytes.take(5)) != '%PDF-') throw const NotAPdf();
          shared.add(name);
        }),
        photoSourceProvider.overrideWithValue(photos),
        photoEncoderProvider.overrideWithValue((bytes) async => 'data:image/jpeg;base64,${base64Encode(bytes)}'),
        scanBarcodeProvider.overrideWithValue((_) async => scanned),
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
  final photos = FakePhotos();
  final links = StreamController<Uri>.broadcast();
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  late final ProviderContainer container;
  final opened = <String>[];
  final external = <Uri>[];
  final shared = <String>[];
  String? scanned;

  Future<void> pump(WidgetTester tester, {Size size = const Size(400, 5000)}) async {
    // The view, not only the surface: the app reads its width from MediaQuery.
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    addTearDown(dispose);
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const WarehouseApp()));
    await tester.pumpAndSettle();
  }

  void dispose() {
    container.dispose();
    links.close();
  }
}
