// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// KINAN Admin routes (relative to API_PREFIX), from `src/server.js`. The server checks every call: the owner, an
/// admin, or an employee with the section granted (`src/services/accounts/staffAccess.js`); anything else answers 403.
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

  // Batch 2 (D3–D8). Money-moving routes (cancel, procure, refunds, payouts) are deliberately absent.
  static const orders = 'admin/orders';
  static String order(String id) => 'admin/orders/${Uri.encodeComponent(id)}';
  static const notifications = 'admin/notifications';
  static String notificationRead(String id) => 'admin/notifications/${Uri.encodeComponent(id)}/read';
  static const notificationsReadAll = 'admin/notifications/read-all';
  static const exceptions = 'admin/exceptions';
  static const tasks = 'admin/tasks';
  static String task(String id) => 'admin/tasks/${Uri.encodeComponent(id)}';
  static const listings = 'admin/listings';
  static String listingApprove(String id) => 'admin/listings/${Uri.encodeComponent(id)}/approve';
  static String listingReject(String id) => 'admin/listings/${Uri.encodeComponent(id)}/reject';
  static const returns = 'admin/returns';
  static const requests = 'admin/requests';
  static String request(String id) => 'admin/requests/${Uri.encodeComponent(id)}';
  static const payouts = 'admin/payouts';
  static const ledger = 'admin/ledger';
}
