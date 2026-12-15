// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';

import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/seller_auth_repository_impl.dart';
import 'domain/seller_account.dart';

const _deviceDisplayKeys = {'kinan_lang', 'kinan_theme'};

final sellerAuthRepositoryProvider = Provider<SellerAuthRepository>(
  (ref) => SellerAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    api: ref.watch(kinanApiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [
      ...ref.watch(localDataErasersProvider),
      // Language and theme are device display settings: seller.html keeps them in localStorage after logout.
      for (final key in SavedPreferences.keys.difference(_deviceDisplayKeys))
        CallbackEraser(key, () => ref.read(preferencesStoreProvider).write(key, null)),
    ],
  ),
);

/// The signed-in seller account, or null (signed out). Starts by restoring the stored session.
final sellerAccountProvider = AsyncNotifierProvider<SellerAccountController, SellerAccount?>(SellerAccountController.new);

class SellerAccountController extends AsyncNotifier<SellerAccount?> {
  @override
  Future<SellerAccount?> build() async {
    // The server ending the session (401) signs the seller out here too.
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await ref.read(sellerAuthRepositoryProvider).restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } catch (_) {
      return null; // offline or expired: show the sign-in screen
    }
  }

  /// Throws the repository's errors (wrong password, [NotASellerAccount]) for the form to show.
  Future<void> signIn(String email, String password) async {
    final a = await ref.read(sellerAuthRepositoryProvider).signIn(email, password);
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> changePassword({required String current, required String password}) async {
    await ref.read(sellerAuthRepositoryProvider).changePassword(current: current, password: password);
    final a = state.value;
    if (a != null) state = AsyncData(SellerAccount(user: a.user, isSeller: true));
    ref.invalidate(sellerShopProvider);
  }

  Future<void> signOut() async {
    await ref.read(sellerAuthRepositoryProvider).signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}

/// The seller's shop (status, terms). Re-read after accepting the terms or pulling to refresh.
final sellerShopProvider = FutureProvider.autoDispose<SellerShop>((ref) => ref.watch(sellerAuthRepositoryProvider).shop());
