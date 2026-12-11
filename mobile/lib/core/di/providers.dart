// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart' show WidgetsBinding;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../network/api_client.dart';
import '../network/kinan_api_client.dart';
import '../push/push_providers.dart';
import '../push/push_token_registry.dart';
import '../session/session_controller.dart';
import '../storage/local_data_eraser.dart';
import '../storage/token_store.dart';

/// Set once in main() from the build's defines: `ProviderScope(overrides: [appConfigProvider.overrideWithValue(c)])`.
final appConfigProvider = Provider<AppConfig>((ref) => throw StateError('appConfigProvider must be overridden in main()'));

final tokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());

/// Fires when the server ended the session (401 and no valid refresh). The app returns to guest mode.
class SessionEvents {
  final _expired = StreamController<void>.broadcast();
  Stream<void> get expired => _expired.stream;
  void notifyExpired() => _expired.add(null);
  Future<void> dispose() => _expired.close();
}

final sessionEventsProvider = Provider<SessionEvents>((ref) {
  final events = SessionEvents();
  ref.onDispose(events.dispose);
  return events;
});

final dioProvider = Provider<Dio>((ref) {
  final events = ref.watch(sessionEventsProvider);
  final dio = createDio(
    config: ref.watch(appConfigProvider),
    tokens: ref.watch(tokenStoreProvider),
    onSessionExpired: events.notifyExpired,
  );
  ref.onDispose(dio.close);
  return dio;
});

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient(ref.watch(dioProvider)));

/// Typed access to the backend (paths + checked JSON), used by the feature repositories.
final kinanApiClientProvider = Provider<KinanApiClient>((ref) => KinanApiClient(ref.watch(apiClientProvider)));

/// Bare client for direct uploads to pre-signed storage URLs (no auth header, no interceptors).
final uploadDioProvider = Provider<Dio>((ref) => createUploadDio());

/// This phone's push registration: the FCM service when push is configured for the build, otherwise a no-op.
final pushTokenRegistryProvider = Provider<PushTokenRegistry>(
  (ref) => ref.watch(pushNotificationServiceProvider) ?? const NoopPushTokenRegistry(),
);

/// Everything personal the app keeps on the phone, erased on sign-out and on account deletion. The core list covers
/// core storage; `main.dart` overrides it to add the features' own data (cart, Google SDK account) — see
/// `lib/composition.dart`. Order: the session token goes first, so nothing can be sent as the customer afterwards.
final localDataErasersProvider = Provider<List<LocalDataEraser>>((ref) => coreLocalDataErasers(ref));

List<LocalDataEraser> coreLocalDataErasers(Ref ref) => [
  CallbackEraser('tokens', ref.read(tokenStoreProvider).clear),
  CallbackEraser('profile', ref.read(profileCacheProvider).clear),
  CallbackEraser('push', ref.read(pushTokenRegistryProvider).clearLocal),
];

/// The customer's language for backend texts (`lang`): Arabic or English, from the device locale.
final appLanguageProvider = Provider<String>((ref) => WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'ar' ? 'ar' : 'en');
