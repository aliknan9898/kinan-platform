// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// KINAN Admin routes (relative to API_PREFIX), from `src/server.js`. The server checks every call: the owner, an
/// admin, or an employee with the section granted (`src/services/staffAccess.js`); anything else answers 403.
abstract final class AdminPaths {
  static const login = 'auth/login';
  static const googleHandoff = 'auth/google/handoff';
  static const logout = 'auth/logout';
  static const me = 'me';
  static const overview = 'admin/overview';
  static const presence = 'admin/team/presence';

  // Owner only.
  static const team = 'admin/team';
  static const sections = 'admin/staff-access';
  static String employee(String id) => 'admin/team/${Uri.encodeComponent(id)}';
  static String activity(String id) => '${employee(id)}/activity';
}
