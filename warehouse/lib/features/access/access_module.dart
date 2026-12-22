// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/warehouse_auth_repository_impl.dart';
import 'domain/warehouse_account.dart';

export 'domain/warehouse_account.dart';

/// Language and theme are device display settings: they stay after sign-out.
const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

final whAuthRepositoryProvider = Provider<WhAuthRepository>(
  (ref) => WhAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in warehouse team member, or null (signed out).
final whAccountProvider = AsyncNotifierProvider<WhAccountController, WhAccount?>(WhAccountController.new);

class WhAccountController extends AsyncNotifier<WhAccount?> {
  @override
  Future<WhAccount?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(whAuthRepositoryProvider).restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } catch (_) {
      return null; // offline or expired
    }
  }

  Future<void> signIn(String email, String password) async {
    final a = await ref.read(whAuthRepositoryProvider).signIn(email, password);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signOut() async {
    await ref.read(whAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}
