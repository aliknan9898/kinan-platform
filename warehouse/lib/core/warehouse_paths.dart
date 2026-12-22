// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// KINAN Warehouse routes (relative to API_PREFIX), from `src/server.js` (`WH = ['warehouse', 'admin']`). The
/// server checks the role on every call; anything else answers 403.
abstract final class WhPaths {
  static const login = 'auth/login';
  static const logout = 'auth/logout';
  static const me = 'me';
  static const overview = 'warehouse/overview';
  static const receive = 'warehouse/receive';
  static const couriers = 'warehouse/couriers';
  static String assign(String parcelId) => 'warehouse/parcels/${Uri.encodeComponent(parcelId)}/assign';
  static String ship(String orderId) => 'warehouse/orders/${Uri.encodeComponent(orderId)}/ship';
  static String qcPhotos(String orderId) => 'warehouse/orders/${Uri.encodeComponent(orderId)}/qc-photos';
  static String delivered(String orderId) => 'warehouse/orders/${Uri.encodeComponent(orderId)}/delivered';
}
