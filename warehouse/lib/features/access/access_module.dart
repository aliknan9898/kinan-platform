// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/session/auth_state.dart';
import 'package:kinan_core/core/session/session_controller.dart';
import 'package:kinan_core/core/storage/local_data_eraser.dart';

import 'data/warehouse_auth_repository_impl.dart';
import 'domain/warehouse_account.dart';

/// Erasers other features add for what they keep on the phone. Wired in `lib/composition.dart`.
final featureErasersProvider = Provider<List<LocalDataEraser>>((ref) => const []);

final warehouseAuthRepositoryProvider = Provider<WarehouseAuthRepository>(
  (ref) => WarehouseAuthRepositoryImpl(
    raw: ref.watch(apiClientProvider),
    tokens: ref.watch(tokenStoreProvider),
    erasers: [...ref.watch(localDataErasersProvider), ...ref.watch(featureErasersProvider)],
  ),
);

/// The signed-in member of staff, or null (sign-in page). An error means the saved session could not be checked
/// (no connection): it is kept, and the start page offers to try again.
final warehouseAccountProvider = AsyncNotifierProvider<WarehouseAccountController, WarehouseAccount?>(
  WarehouseAccountController.new,
  retry: (_, _) => null, // the person taps "Try again"
);

class WarehouseAccountController extends AsyncNotifier<WarehouseAccount?> {
  WarehouseAuthRepository get _repo => ref.read(warehouseAuthRepositoryProvider);

  @override
  Future<WarehouseAccount?> build() async {
    ref.listen(sessionProvider, (_, next) {
      if (next is! AuthenticatedState && state.value != null) state = const AsyncData(null);
    });
    try {
      final a = await _repo.restore();
      if (a != null) await ref.read(sessionProvider.notifier).signedIn(a.user);
      return a;
    } on NoWarehouseAccess {
      return null;
    } on ApiException catch (e) {
      if (e.kind == ApiErrorKind.unauthorized) return null; // expired: the interceptor cleared the session
      rethrow;
    }
  }

  Future<void> _signedIn(Future<WarehouseAccount> attempt) async {
    final a = await attempt;
    await ref.read(sessionProvider.notifier).signedIn(a.user);
    state = AsyncData(a);
  }

  Future<void> signIn(String email, String password) => _signedIn(_repo.signIn(email, password));
  Future<void> signInWithGoogleCode(String code, String verifier) => _signedIn(_repo.signInWithGoogleCode(code, verifier));

  Future<void> signOut() async {
    await _repo.signOut();
    ref.read(sessionProvider.notifier).becameGuest();
    state = const AsyncData(null);
  }
}
