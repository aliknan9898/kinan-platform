// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Kinan Ship routes (relative to API_PREFIX, like `KinanPaths`), from `src/server.js`. Prices are whole EUR cents.
abstract final class ShipPaths {
  static const login = 'auth/login';
  static const googleHandoff = 'auth/google/handoff';
  static const apple = 'auth/apple';
  static const phoneVerify = 'auth/phone/verify';
  static const logout = 'auth/logout';
  static const me = 'me';
  static const config = 'ship/config';
  static const quotes = 'ship/quotes';
  static const bookings = 'ship/bookings';
  static const warehouses = 'ship/warehouses';

  /// The signed-in customer's parcels in our warehouses, the services on them, and collecting several in one box.
  static const parcels = 'ship/parcels';
  static const services = 'ship/services';
  static String service(String id, String action) => '$services/${Uri.encodeComponent(id)}/$action';
  static const collect = 'ship/collect';
  static String collectPlan(String id, String action) => '$collect/${Uri.encodeComponent(id)}/$action';
  static String booking(String ref) => '$bookings/${Uri.encodeComponent(ref)}';
  static String demoPay(String ref) => '${booking(ref)}/demo-pay';
  static String cancel(String ref) => '${booking(ref)}/cancel';
  static String label(String ref) => '${booking(ref)}/label';
  static String invoice(String ref) => '${booking(ref)}/invoice';
}
