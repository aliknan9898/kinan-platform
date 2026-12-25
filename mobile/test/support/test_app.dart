// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:kinan_device/browser_sign_in.dart';
import 'package:kinan_device/site_links.dart';
import 'package:kinan_shop/composition.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/deep_link/app_link_source.dart';
import 'package:kinan_shop/core/deep_link/deep_link_providers.dart';
import 'package:kinan_shop/core/di/providers.dart';
import 'package:kinan_shop/core/preferences/app_preferences.dart';
import 'package:kinan_shop/core/push/push_messaging.dart';
import 'package:kinan_shop/core/push/push_providers.dart';
import 'package:kinan_shop/core/network/api_client.dart';
import 'package:kinan_shop/core/push/push_token_registry.dart';
import 'package:kinan_shop/core/session/profile_cache.dart';
import 'package:kinan_shop/core/session/session_controller.dart';
import 'package:kinan_shop/core/storage/token_store.dart';
import 'package:kinan_shop/features/auth/auth_module.dart';
import 'package:kinan_shop/features/auth/data/social/apple_sign_in_service.dart';
import 'package:kinan_shop/features/auth/data/social/google_sign_in_service.dart';
import 'package:kinan_shop/features/auth/domain/auth_failure.dart';
import 'package:kinan_shop/features/cart_checkout/cart_module.dart';
import 'package:kinan_shop/features/cart_checkout/data/local_cart_store.dart';

import 'fake_http.dart';

class FakeGoogle implements GoogleSignInService {
  FakeGoogle({this.token = 'google-id-token'});
  String? token; // null → the customer cancels
  int signOuts = 0;
  bool failSignOut = false;
  @override
  Future<String> idToken() async => token ?? (throw const AuthFailure(AuthFailureKind.cancelled));
  @override
  Future<void> signOut() async {
    signOuts++;
    if (failSignOut) throw StateError('google sdk failure (test)');
  }
}

class FakeApple implements AppleSignInService {
  FakeApple({this.available = true});
  bool available;
  bool cancel = false;
  @override
  Future<bool> isAvailable() async => available;
  @override
  Future<AppleCredential> signIn() async {
    if (cancel) throw const AuthFailure(AuthFailureKind.cancelled);
    return const AppleCredential(identityToken: 'apple-id-token', rawNonce: 'raw-nonce-123', authorizationCode: 'code', name: 'Test');
  }
}

/// Opened links (Universal Links / App Links), pushed by the test.
class FakeLinks implements AppLinkSource {
  final controller = StreamController<Uri>.broadcast();
  @override
  Stream<Uri> get links => controller.stream;
}

/// Firebase Messaging stand-in.
class FakeMessaging implements PushMessaging {
  bool allow = true;
  String? token = 'fcm-token-1';
  int deletes = 0;
  PushMessage? initial;
  final opened = StreamController<PushMessage>.broadcast();
  final foreground = StreamController<PushMessage>.broadcast();
  final refresh = StreamController<String>.broadcast();
  @override
  Future<bool> requestPermission() async => allow;
  @override
  Future<String?> getToken() async => token;

  /// iOS: whether (and when) the APNs token arrives.
  Future<bool> Function() ready = () async => true;
  @override
  Future<bool> waitUntilReady() => ready();
  @override
  Stream<String> get onTokenRefresh => refresh.stream;
  @override
  Future<void> deleteToken() async {
    deletes++;
    token = null;
  }

  @override
  Future<PushMessage?> initialMessage() async => initial;
  @override
  Stream<PushMessage> get onOpened => opened.stream;
  @override
  Stream<PushMessage> get onForeground => foreground.stream;
}

class FakePush implements PushTokenRegistry {
  int cleared = 0;
  int unregistered = 0;
  @override
  Future<void> clearLocal() async => cleared++;
  @override
  Future<void> unregister() async => unregistered++;
}

/// The real providers and wiring (composition included), with every device / network edge replaced by a fake.
class TestApp {
  TestApp(
    FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {
    AuthTokens? session,
    PushMessaging? messaging,
    AppLinkSource? links,
    bool onboarded = true,
    bool aiConsent = true,
    String language = 'en',
  }) : links = links ?? FakeLinks(),
       adapter = FakeAdapter(handler),
       tokens = InMemoryTokenStore(session) {
    FlutterSecureStorage.setMockInitialValues({});
    container = ProviderContainer(
      overrides: [
        pushMessagingProvider.overrideWithValue(messaging),
        devicePlatformProvider.overrideWithValue('ios'),
        appLinkSourceProvider.overrideWithValue(this.links),
        appConfigProvider.overrideWithValue(config),
        savedPreferencesProvider.overrideWithValue(SavedPreferences(language: language, onboarded: onboarded, aiConsent: aiConsent)),
        preferencesStoreProvider.overrideWithValue(preferences),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(profile),
        localCartStoreProvider.overrideWithValue(cart),
        googleSignInServiceProvider.overrideWithValue(google),
        appleSignInServiceProvider.overrideWithValue(apple),
        // With a messaging fake the real PushNotificationService is the registry; otherwise a counting fake.
        if (messaging == null)
          pushTokenRegistryProvider.overrideWithValue(push)
        else
          pushTokenRegistryProvider.overrideWith((ref) => ref.watch(pushNotificationServiceProvider) ?? const NoopPushTokenRegistry()),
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
        openExternalProvider.overrideWithValue((url) async {
          external.add(url);
          return true;
        }),
        openSitePageProvider.overrideWithValue((path) async => sitePages.add(path)),
        ...compositionOverrides(),
      ],
    );
  }

  static final config = AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop');
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  final profile = InMemoryProfileCache();
  final preferences = MemoryPreferencesStore();
  final cart = InMemoryLocalCartStore();
  final google = FakeGoogle();
  final apple = FakeApple();

  final AppLinkSource links;

  /// Pages opened in the phone's browser.
  final external = <Uri>[];

  /// Pages of kinan.shop opened in the phone's browser.
  final sitePages = <String>[];
  final push = FakePush();
  late final ProviderContainer container;

  void dispose() => container.dispose();
}

/// Lets queued microtasks / stream events run.
Future<void> settle() => Future<void>.delayed(Duration.zero);
