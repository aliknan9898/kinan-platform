// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/session/auth_state.dart';

/// Who may use the app, the same rule as the web page: the warehouse and admin roles, and the platform owner (their
/// role can be another one). The server checks every warehouse request again (`WH` in src/server.js).
class WarehouseAccount {
  const WarehouseAccount(this.user);
  final SessionUser user;

  static bool allowed({required String role, required bool owner}) => owner || role == 'warehouse' || role == 'admin';
}

/// Signed in to Kinan, but the account has no warehouse access.
class NoWarehouseAccess implements Exception {
  const NoWarehouseAccess();
}

abstract interface class WarehouseAuthRepository {
  Future<WarehouseAccount> signIn(String email, String password);
  Future<WarehouseAccount> signInWithGoogleCode(String code, String verifier);
  Future<WarehouseAccount?> restore();
  Future<void> signOut();
}
