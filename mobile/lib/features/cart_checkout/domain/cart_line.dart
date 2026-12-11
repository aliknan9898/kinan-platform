// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// One cart line, as the backend stores it (`/api/buyer/cart`: listing_id, mp_sku_id, qty, title).
class CartLine {
  const CartLine({required this.listingId, this.mpSkuId = '', required this.qty, this.title = ''});

  static const maxQty = 999;
  static const maxLines = 100;
  static const maxTitle = 120;

  final String listingId;

  /// Variant id; empty for products without variants.
  final String mpSkuId;
  final int qty;
  final String title;

  /// Same product + same variant = same line.
  String get key => '$listingId|$mpSkuId';

  CartLine copyWith({int? qty, String? title}) =>
      CartLine(listingId: listingId, mpSkuId: mpSkuId, qty: qty ?? this.qty, title: title ?? this.title);

  @override
  bool operator ==(Object other) =>
      other is CartLine && other.listingId == listingId && other.mpSkuId == mpSkuId && other.qty == qty && other.title == title;
  @override
  int get hashCode => Object.hash(listingId, mpSkuId, qty, title);
  @override
  String toString() => 'CartLine($key x$qty)';
}
