// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/staff_auth_repository_impl.dart';
import 'domain/staff_account.dart';

/// Language and theme are device display settings: they stay after sign-out, as on the website.
const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

/// Erasers other features add for what they keep on the phone (saved bookings). Wired in `lib/composition.dart`.
final featureErasersProvider = Provider<List<LocalDataEraser>>((ref) => const []);

final staffAuthRepositoryProvider = Provider<StaffAuthRepository>(
  (ref) => StaffAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      ...ref.watch(featureErasersProvider),
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in account, or null. Kinan Ship works signed out too once it opens to everyone; while it is a staff
/// preview the server answers 404 until a staff account signs in.
final staffAccountProvider = AsyncNotifierProvider<StaffAccountController, StaffAccount?>(StaffAccountController.new);

class StaffAccountController extends AsyncNotifier<StaffAccount?> {
  @override
  Future<StaffAccount?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(staffAuthRepositoryProvider).restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } catch (_) {
      return null; // offline or expired
    }
  }

  Future<void> signIn(String email, String password) async {
    final a = await ref.read(staffAuthRepositoryProvider).signIn(email, password);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signOut() async {
    await ref.read(staffAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}
