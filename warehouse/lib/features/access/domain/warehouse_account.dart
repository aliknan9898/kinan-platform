// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/session/auth_state.dart';

/// The signed-in warehouse team member (`publicUser` in src/auth.js). The app only decides what to show; the server
/// refuses every warehouse route to any other role (403).
class WhAccount {
  const WhAccount({required this.user, this.owner = false});

  factory WhAccount.fromJson(Map<String, dynamic> j) => WhAccount(user: SessionUser.fromJson(j), owner: j['owner'] == true);

  final SessionUser user;
  final bool owner;

  /// The roles the warehouse routes accept (`WH` in src/server.js).
  static const warehouseRoles = {'warehouse', 'admin'};

  bool get isStaff => owner || warehouseRoles.contains(user.role);
}

class NotStaffAccount implements Exception {
  const NotStaffAccount();
}

abstract interface class WhAuthRepository {
  Future<WhAccount> signIn(String email, String password);
  Future<WhAccount?> restore();
  Future<void> signOut();
}
