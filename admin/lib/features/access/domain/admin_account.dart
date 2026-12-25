// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/session/auth_state.dart';

/// No access / View / Manage for one Admin section (stored grants use the section `id` of src/services/accounts/staffAccess.js).
enum AccessLevel { none, view, manage }

AccessLevel accessLevelOf(Object? v) => switch (v) {
  'manage' => AccessLevel.manage,
  'view' => AccessLevel.view,
  _ => AccessLevel.none,
};

/// The signed-in Admin account (`publicUser` in src/auth.js). The app only hides what is not granted; the server
/// refuses it anyway (403), so a stale map on the phone can never open anything.
class AdminAccount {
  const AdminAccount({required this.user, this.owner = false, this.access = const {}, this.status = 'active'});

  factory AdminAccount.fromJson(Map<String, dynamic> j) => AdminAccount(
    user: SessionUser.fromJson(j),
    owner: j['owner'] == true,
    status: j['status'] is String ? j['status'] as String : 'active',
    access: {
      if (j['access'] case final Map<String, dynamic> m)
        for (final e in m.entries)
          if (accessLevelOf(e.value) != AccessLevel.none) e.key: accessLevelOf(e.value),
    },
  );

  final SessionUser user;
  final bool owner;
  final String status;
  final Map<String, AccessLevel> access;

  /// Staff roles the admin dashboard knows (`STAFF` + `operator` in src/server.js).
  static const staffRoles = {'admin', 'operator', 'procurement', 'finance', 'support'};

  /// Whether this account belongs in KINAN Admin at all (customers and sellers do not).
  bool get isStaff => owner || staffRoles.contains(user.role);

  /// An employee with per-section grants (the board's "limited access" home).
  bool get limited => !owner && user.role == 'operator';

  /// Owner and admins see every section; an employee only what the owner granted; the older fixed staff roles keep
  /// the overview and orders they always had.
  AccessLevel levelFor(String section) {
    if (owner || user.role == 'admin') return AccessLevel.manage;
    if (user.role == 'operator') return access[section] ?? AccessLevel.none;
    return (_legacy[user.role] ?? const {}).contains(section) ? AccessLevel.view : AccessLevel.none;
  }

  /// What the fixed roles reach on the server (STAFF / FIN / CARE / PEOPLE in src/server.js), shown read-only here;
  /// the server stays the judge of every action.
  static const _legacy = <String, Set<String>>{
    'procurement': {'overview', 'orders', 'exceptions', 'requests'},
    'finance': {'overview', 'orders', 'exceptions', 'payouts', 'reports', 'returns'},
    'support': {'overview', 'orders', 'exceptions', 'requests', 'returns'},
  };

  bool sees(String section) => levelFor(section) != AccessLevel.none;
}

class NotStaffAccount implements Exception {
  const NotStaffAccount();
}

abstract interface class AdminAuthRepository {
  Future<AdminAccount> signIn(String email, String password);

  /// Ends "Continue with Google": the one-time code from the kinanadmin://signin link + this app's PKCE verifier.
  Future<AdminAccount> signInWithGoogleCode(String code, String verifier);
  Future<AdminAccount?> restore();
  Future<void> signOut();
}
