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
import 'package:kinan_device/site_links.dart';
import 'package:kinan_ship/app.dart';
import 'package:kinan_ship/composition.dart';
import 'package:kinan_ship/core/pdf_share.dart';
import 'package:kinan_ship/core/ship_links.dart';
import 'package:kinan_ship/features/access/access_module.dart';
import 'package:kinan_ship/features/access/data/google_sign_in_links.dart';
import 'package:kinan_ship/features/bookings/bookings_module.dart';
import 'package:kinan_ship/features/bookings/domain/booking.dart';
import 'package:material_ui/material_ui.dart';

import 'fake_http.dart';

/// Saved bookings in memory (the real store is the Keychain / Keystore).
class MemorySavedBookings implements SavedBookingsStore {
  final items = <SavedBooking>[];
  @override
  Future<List<SavedBooking>> all() async => List.of(items);
  @override
  Future<void> remember(SavedBooking b) async => items
    ..removeWhere((e) => e.ref == b.ref)
    ..insert(0, b);
  @override
  Future<void> forget(String ref) async => items.removeWhere((e) => e.ref == ref);
  @override
  Future<void> clear() async => items.clear();
}

/// kinanship:// links pushed by the test.
class FakeSignInLinks implements SignInLinks {
  final _c = StreamController<Uri>.broadcast();
  void push(String link) => _c.add(Uri.parse(link));
  @override
  Stream<Uri> get links => _c.stream;
}

/// The system's Apple sheet, answered by the test.
class FakeAppleSignIn implements AppleSignIn {
  FakeAppleSignIn(this.answer);
  final Future<AppleCredential?> Function() answer;
  @override
  Future<bool> isAvailable() async => true; // the plugin says so on Android too
  @override
  Future<AppleCredential?> request() => answer();
}

/// The real Ship providers over a [FakeAdapter]: no network, no device storage.
class ShipTestApp {
  ShipTestApp(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    AuthTokens? session,
    String language = 'en',
    AppleSignIn? apple,
  }) : adapter = FakeAdapter(handler),
       tokens = InMemoryTokenStore(session) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        ...shipOverrides,
        if (apple != null) appleSignInProvider.overrideWithValue(apple),
        appConfigProvider.overrideWithValue(AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop')),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, theme: 'light')),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(InMemoryProfileCache()),
        savedBookingsStoreProvider.overrideWithValue(saved),
        signInLinksProvider.overrideWithValue(links),
        openSitePageProvider.overrideWithValue((path) async => opened.add(path)),
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        pdfSharerProvider.overrideWithValue((bytes, name, _) async {
          if (String.fromCharCodes(bytes.take(5)) != '%PDF-') throw const NotAPdf();
          shared.add(name);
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
  final saved = MemorySavedBookings();
  final links = FakeSignInLinks();
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  late final ProviderContainer container;
  final opened = <String>[];
  final external = <Uri>[];
  final shared = <String>[];

  Future<void> pump(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const ShipApp()));
    await tester.pumpAndSettle();
  }

  void dispose() => container.dispose();
}
