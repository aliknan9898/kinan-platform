// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Warehouse routes (relative to API_PREFIX), from `src/server.js`. Each one checks the role on the server (WH).
abstract final class WarehousePaths {
  static const login = 'auth/login';
  static const googleHandoff = 'auth/google/handoff';
  static const logout = 'auth/logout';
  static const me = 'me';
  static const overview = 'warehouse/overview';
  static const receive = 'warehouse/receive';
  static const couriers = 'warehouse/couriers';
  static String assign(String parcelId) => 'warehouse/parcels/${Uri.encodeComponent(parcelId)}/assign';
  static String _order(String id) => 'warehouse/orders/${Uri.encodeComponent(id)}';
  static String ship(String id) => '${_order(id)}/ship';
  static String rates(String id) => '${_order(id)}/rates';
  static String label(String id) => '${_order(id)}/label';
  static String photos(String id) => '${_order(id)}/qc-photos';
  static String delivered(String id) => '${_order(id)}/delivered';
  static String shipmentLabel(String id) => 'warehouse/shipments/${Uri.encodeComponent(id)}/label';
}
