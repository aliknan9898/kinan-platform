// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Seller Center routes (relative to API_PREFIX, like `KinanPaths`). Answers carry money in major units.
abstract final class SellerPaths {
  static const login = 'auth/login';
  static const logout = 'auth/logout';
  static const googleHandoff = 'auth/google/handoff';
  static const me = 'me';
  static const shop = 'seller/me';
  static const password = 'seller/password';
  static const terms = 'seller/terms';
  static const dashboard = 'seller/dashboard';
  static const stats = 'seller/stats';
  static const products = 'seller/products';
  static String product(String id) => 'seller/products/${Uri.encodeComponent(id)}';
  static String resyncProduct(String id) => '${product(id)}/resync';
  static const kinanCatalog = 'seller/kinan-catalog';
  static String kinanCatalogItem(String id) => '$kinanCatalog/${Uri.encodeComponent(id)}';
  static const manualProduct = 'seller/products/manual';
  static String editManualProduct(String id) => '${product(id)}/manual';

  /// Reading a supplier's product (nothing is saved) and sending it to Kinan's review. Taobao has the plain paths.
  static String supplierPublish(String source) => source == 'taobao' ? products : '$products/$source';
  static String supplierPreview(String source) => '${supplierPublish(source)}/preview';
  static const linkPreview = '$products/link-preview';
  static const bulkProducts = '$products/bulk';
  static const removeProducts = 'seller/products/remove';
  static const orders = 'seller/orders';
  static String hideOrder(String id) => 'seller/orders/${Uri.encodeComponent(id)}/hide';
  static const hideOrders = 'seller/orders/hide';
  static const hideCancelledOrders = 'seller/orders/hide-cancelled';
  static String orderMessages(String id) => 'seller/orders/${Uri.encodeComponent(id)}/messages';
  static const earnings = 'seller/earnings';
  static const statement = 'seller/statement.pdf';
}
