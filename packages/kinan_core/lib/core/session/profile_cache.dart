// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'auth_state.dart';

/// Last known profile of the signed-in customer, so the app opens signed in while offline. Personal data, so it
/// lives in the Keychain / Keystore like the tokens — never SharedPreferences.
abstract interface class ProfileCache {
  Future<SessionUser?> read();
  Future<void> write(SessionUser user);
  Future<void> clear();
}

/// For tests.
class InMemoryProfileCache implements ProfileCache {
  SessionUser? value;
  @override
  Future<SessionUser?> read() async => value;
  @override
  Future<void> write(SessionUser user) async => value = user;
  @override
  Future<void> clear() async => value = null;
}
