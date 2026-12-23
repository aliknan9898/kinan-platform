// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../domain/cart_line.dart';

/// Backend / storage JSON for [CartLine] (snake_case, exactly as `/api/buyer/cart`).
Map<String, dynamic> cartLineToJson(CartLine l) => {'listing_id': l.listingId, 'mp_sku_id': l.mpSkuId, 'qty': l.qty, 'title': l.title};

CartLine? cartLineFromJson(Object? j) {
  if (j is! Map) return null;
  final id = j['listing_id'];
  if (id == null || '$id'.isEmpty) return null;
  final qty = j['qty'];
  return CartLine(
    listingId: '$id',
    mpSkuId: j['mp_sku_id'] == null ? '' : '${j['mp_sku_id']}',
    qty: qty is num ? qty.toInt().clamp(1, CartLine.maxQty) : 1,
    title: j['title'] is String ? j['title'] as String : '',
  );
}

List<CartLine> cartLinesFromJson(Object? items) => items is List ? items.map(cartLineFromJson).whereType<CartLine>().toList() : const [];
