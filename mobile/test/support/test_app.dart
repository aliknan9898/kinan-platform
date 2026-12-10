// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_shop/composition.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/di/providers.dart';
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
  TestApp(FutureOr<ResponseBody> Function(RequestOptions o, int call) handler, {AuthTokens? session})
    : adapter = FakeAdapter(handler),
      tokens = InMemoryTokenStore(session) {
    container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWithValue(config),
        appLanguageProvider.overrideWithValue('en'),
        tokenStoreProvider.overrideWithValue(tokens),
        profileCacheProvider.overrideWithValue(profile),
        localCartStoreProvider.overrideWithValue(cart),
        googleSignInServiceProvider.overrideWithValue(google),
        appleSignInServiceProvider.overrideWithValue(apple),
        pushTokenRegistryProvider.overrideWithValue(push),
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
        ...compositionOverrides(),
      ],
    );
  }

  static final config = AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop');
  final FakeAdapter adapter;
  final InMemoryTokenStore tokens;
  final profile = InMemoryProfileCache();
  final cart = InMemoryLocalCartStore();
  final google = FakeGoogle();
  final apple = FakeApple();
  final push = FakePush();
  late final ProviderContainer container;

  void dispose() => container.dispose();
}

/// Lets queued microtasks / stream events run.
Future<void> settle() => Future<void>.delayed(Duration.zero);
