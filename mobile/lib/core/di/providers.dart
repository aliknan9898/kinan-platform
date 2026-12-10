// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../network/api_client.dart';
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
